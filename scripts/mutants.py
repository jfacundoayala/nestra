"""Breaks the rules in contracts/mutants.txt one at a time and checks that the
tests notice. It works on copies, so the contracts are never touched.

    python scripts/mutants.py                  all of them
    python scripts/mutants.py E8 signature     only those that say E8 or signature
    python scripts/mutants.py --part 1/8       the first eighth, to share the work
    python scripts/mutants.py --jobs 2 --dir C:/t/mutants

It needs what the tests need: Rust with wasm32v1-none and the Stellar CLI. The
random tests make fewer rounds here, to finish sooner.

A name that ends in [second lock] is a check that repeats another one: without
it nothing changes, so no test can notice. docs/audits/broken-rules.md says why.
"""
import argparse, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from queue import Empty, Queue

CONTRACTS = Path(__file__).resolve().parent.parent / 'contracts'


def read_mutants():
    """[(file, name, before, after)]"""
    found, file = [], None
    for line in (CONTRACTS / 'mutants.txt').read_text(encoding='utf-8').splitlines():
        if line.startswith('=== '):
            file = line[4:]
        elif file and line.startswith('# '):
            found.append((file, line[2:], [], []))
        elif file and line[:1] in ('-', '+'):
            found[-1][2 if line[0] == '-' else 3].append(line[1:])
    return [(f, name, '\n'.join(a), '\n'.join(b)) for f, name, a, b in found]


def run(command, folder, target):
    done = subprocess.run(command, cwd=folder, env={**os.environ, 'CARGO_TARGET_DIR': str(target), 'NESTRA_ROUNDS': '20'},
                          capture_output=True, text=True, encoding='utf-8', errors='replace')
    return done.returncode, done.stdout + done.stderr


def build(name, work, target):
    return run(['stellar', 'contract', 'build', '--locked', '--manifest-path', f'{name}/Cargo.toml', '--out-dir', 'wasm'], work, target)


def check(file, work, target):
    """What the tests say about the copy as it is now."""
    name = file.split('/')[0]
    if name == 'nestra':
        return run(['cargo', 'test', '--locked'], work / 'nestra', target)
    # The tests of the gate use the compiled files of the gate and the mailbox.
    code, said = build(name, work, target)
    return (code, said) if code else run(['cargo', 'test', '--locked'], work / ('permit' if name == 'permit' else 'gate'), target)


def failures(said):
    """The tests that failed. Those that follow one rule go first: they say more than the random ones."""
    failed = set(re.findall(r'^test test::(?:\w+::)?(\w+)(?: - should panic)? \.\.\. FAILED', said, re.M))
    return sorted(failed, key=lambda t: (t.startswith(('any_', 'random_')), t))


def worker(number, base, jobs, results, files):
    work, target = base / f'copy{number}', base / f'target{number}'
    shutil.copytree(CONTRACTS, work, ignore=shutil.ignore_patterns('target', 'test_snapshots', 'wasm'), dirs_exist_ok=True)
    for file in work.glob('*/src/*.rs'):
        file.touch()  # so a run that was cut in the middle does not leave a broken rule compiled
    for name in ('nestra', 'mailbox', 'gate'):
        code, said = build(name, work, target)
        if code:
            results.append((-1, name, 'it does not build before breaking anything', said[-1500:]))
            return
    for file in files:
        code, said = check(file, work, target)
        if code:
            results.append((-1, file, 'the tests fail before breaking anything', failures(said) or said[-1500:]))
            return
    while True:
        try:
            index, (file, name, before, after) = jobs.get_nowait()
        except Empty:
            return
        path = work / file
        right = path.read_text(encoding='utf-8')
        if right.count(before) != 1:
            verdict, detail = 'NOT FOUND', f'{right.count(before)} matches'
        else:
            path.write_text(right.replace(before, after), encoding='utf-8', newline='\n')
            code, said = check(file, work, target)
            path.write_text(right, encoding='utf-8', newline='\n')
            if not file.startswith('nestra/'):
                rebuilt, log = build(file.split('/')[0], work, target)  # the tests of the next contract read this compiled file
                if rebuilt:
                    results.append((-1, file, 'it does not build after putting the rule back', log[-1500:]))
                    return
            failed = failures(said)
            if failed:
                verdict, detail = 'caught', f'`{failed[0]}`' + (f' and {len(failed) - 1} more' if len(failed) > 1 else '')
            elif code:
                verdict, detail = 'DOES NOT COMPILE', next(iter(re.findall(r'^error.*', said, re.M)), '')
            else:
                verdict, detail = 'second lock' if name.endswith('[second lock]') else 'NOT NOTICED', ''
        results.append((index, file, name, verdict, detail))
        print(f'{verdict:16} {name}  {detail}', flush=True)


def main():
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument('words', nargs='*')
    options.add_argument('--part', default='1/1')
    options.add_argument('--jobs', type=int, default=2)
    options.add_argument('--dir', help='where to work, and keep what was compiled for the next time; on Windows, a short path')
    options.add_argument('--table', help='write the results here, as a Markdown table')
    asked = options.parse_args()
    mutants = [m for m in read_mutants() if not asked.words or any(w.lower() in m[1].lower() for w in asked.words)]
    part, parts = map(int, asked.part.split('/'))
    mutants = mutants[part - 1::parts]
    if not mutants:
        sys.exit('No rule matches, so nothing was checked')
    base = Path(asked.dir or tempfile.mkdtemp())
    jobs, results, files = Queue(), [], sorted({m[0] for m in mutants})
    for job in enumerate(mutants):
        jobs.put(job)
    # Rust installs here whatever rust-toolchain.toml asks for. Two copies doing it at once break each other.
    subprocess.run(['cargo', '--version'], cwd=CONTRACTS, check=True)
    with ThreadPoolExecutor(asked.jobs) as pool:
        started = [pool.submit(worker, n, base, jobs, results, files) for n in range(min(asked.jobs, len(mutants)))]
    for s in started:
        s.result()
    if not asked.dir:
        shutil.rmtree(base, ignore_errors=True)
    broken = [r for r in results if r[0] < 0]
    if broken:
        sys.exit('\n'.join(map(str, broken)))
    results.sort()
    caught, second = (sum(r[3] == verdict for r in results) for verdict in ('caught', 'second lock'))
    print(f'\n{caught} of {len(results)} noticed, {second} repeat another check')
    if asked.table:
        rows = [f'| {name} | `{file.split("/")[0]}` | {detail or verdict.lower()} |' for _, file, name, verdict, detail in results]
        Path(asked.table).write_text('| What was broken | Contract | Noticed by |\n|---|---|---|\n' + '\n'.join(rows) + '\n', encoding='utf-8', newline='\n')
    sys.exit(caught + second != len(results))


if __name__ == '__main__':
    main()

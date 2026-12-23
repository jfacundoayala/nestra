//! Finding a good layout is hard and happens off-chain; checking one is cheap.
use crate::Error;
use soroban_sdk::{contracttype, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Piece {
    pub w: u32,
    pub h: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Placement {
    pub x: u32,
    pub y: u32,
    pub rotated: bool,
}

pub const MAX_PIECES: usize = 40;

pub fn check(width: u32, height: u32, gap: u32, pieces: &Vec<Piece>, plan: &Vec<Placement>) -> Result<(), Error> {
    let n = pieces.len() as usize;
    if n == 0 || n > MAX_PIECES || plan.len() as usize != n {
        return Err(Error::LayoutMismatch);
    }
    // (left, top, right, bottom) in u64 so huge inputs cannot overflow.
    let mut r = [(0u64, 0u64, 0u64, 0u64); MAX_PIECES];
    let gap = gap as u64;
    for (i, (p, at)) in pieces.iter().zip(plan.iter()).enumerate() {
        if p.w == 0 || p.h == 0 {
            return Err(Error::LayoutMismatch);
        }
        let (w, h) = if at.rotated { (p.h, p.w) } else { (p.w, p.h) };
        let (x, y) = (at.x as u64, at.y as u64);
        let a = (x, y, x + w as u64, y + h as u64);
        if x < gap || y < gap || a.2 + gap > width as u64 || a.3 + gap > height as u64 {
            return Err(Error::OutOfSheet);
        }
        for b in r[..i].iter() {
            let apart = a.2 + gap <= b.0 || b.2 + gap <= a.0 || a.3 + gap <= b.1 || b.3 + gap <= a.1;
            if !apart {
                return Err(Error::Overlap);
            }
        }
        r[i] = a;
    }
    Ok(())
}

import { pack, type Piece, type Placed, type Size } from '../layout/pack'
import { MATERIALS, PAPER } from './offers'
import { PAINT } from './shops'

type Both = [string, string]
export const PURPOSES = ['study', 'gift', 'home', 'sell', 'play'] as const
export type Purpose = (typeof PURPOSES)[number]

/** Something to make. The written ones, several by Lucía Paz, are also the answer when the AI gives none. */
export interface Idea {
  title: Both
  how: Both
  /** The parts to cut, from the biggest version to the smallest. Empty: it uses the material whole. */
  versions: Piece[][]
  /** Its picture, already finished: public/ideas/<slug>-<material>.webp (scripts/idea_pictures.py). */
  slug?: string
  /** It takes no part out of the sheet, but something has to be cut all the same. */
  cuts?: true
  steps?: [string[], string[]]
  /** The AI thought of it, not us. */
  ai?: boolean
  /** Our server's proof that the idea is its own. Needed to ask for a picture made by the AI. */
  seal?: string
}

interface Written extends Omit<Idea, 'versions'> {
  slug: string
  steps: [string[], string[]]
  purposes: Purpose[]
  /** What people call it, in both languages and without accents. A part of a word is enough. */
  words: string
  /** What people keep in it. It counts only when they do not ask for that very thing. */
  holds?: string
  /** Without it, every board will do. Paper, tiles and marble have their own ideas. */
  only?: string[]
  /** `mm` is the thickness: the parts that go between others are that much shorter. */
  versions: (mm: number) => Piece[][]
}

const THIN = ['mdf', 'greyboard', 'acrylic']
/** No saw at home cuts these, so they have their own ideas. */
const STONE = ['ceramic', 'marble']
const SHEETS = [PAPER]
const one = (w: number, h: number, count = 1): Piece => ({ w, h, count })

export const WRITTEN: Written[] = [
  {
    slug: 'model-base', purposes: ['study'], words: 'maqueta arquitectura edificio casita terreno topograf entrega model architect building landscape terrain base',
    title: ['Base para maqueta', 'Base for a scale model'], how: ['Una hoja A3, A4 o A5 para apoyar tu maqueta.', 'An A3, A4 or A5 base for your scale model.'],
    steps: [['Cortá la base a la medida.', 'Marcá con lápiz dónde va cada volumen.', 'Pegá la maqueta de abajo hacia arriba.'], ['Cut the base to size.', 'Use a pencil to mark where each block goes.', 'Glue the model from the bottom up.']],
    versions: () => [[one(420, 297)], [one(297, 210)], [one(210, 148)]],
  },
  {
    slug: 'coasters', purposes: ['gift', 'home', 'sell'], words: 'posavaso apoyavaso taza cafe coaster mug cup',
    title: ['Juego de posavasos', 'Set of coasters'], how: ['Van debajo de la taza y cuidan la mesa.', 'They go under the mug and protect the table.'],
    steps: [['Cortá los cuadrados y redondeá las esquinas.', 'Lijá los bordes.', 'Pintá tu diseño y protegelo con laca al agua.'], ['Cut the squares and round the corners.', 'Sand the edges.', 'Paint your design and protect it with water-based varnish.']],
    versions: () => [6, 4, 2].map((count) => [one(90, 90, count)]),
  },
  {
    slug: 'organizer', only: THIN, purposes: ['study', 'home', 'gift'], words: 'organiza organize escritorio oficina office lapic portalapic birome utiles orden desk pencil pen stationery tidy', holds: 'cuaderno libreta agenda apunte notebook notepad journal planner',
    title: ['Organizador de escritorio', 'Desk organizer'], how: ['Lápices de un lado y cuadernos del otro.', 'Pencils on one side and notebooks on the other.'],
    steps: [['Cortá la base, el fondo, el frente y los tres lados cortos.', 'Probá todo sin pegar.', 'Pegá primero el fondo y después los lados. El frente va al final.'], ['Cut the base, the back, the front and the three short sides.', 'Check that everything fits before you glue it.', 'Glue the back first and then the sides. The front goes last.']],
    versions: (mm) => [[200, 100, 100, 50], [140, 80, 80, 40]].map(([w, d, back, low]) => [one(w!, d!), one(w!, back!), one(w!, low!), one(d! - 2 * mm, low!, 3)]),
  },
  {
    slug: 'box', only: THIN, purposes: ['gift', 'home', 'sell'], words: 'caja cajita cofre estuche joyero alhajero souvenir guardar envase packag box chest case jewel storage store',
    title: ['Caja con tapa', 'Box with a lid'], how: ['Para regalar, guardar o entregar lo que vendés.', 'For gifts, for storage or to pack what you sell.'],
    steps: [['Cortá la base, la tapa y las cuatro paredes.', 'Pegá las paredes largas y después las cortas.', 'Pegá el rectángulo chico debajo de la tapa para que no se corra.'], ['Cut the base, the lid and the four walls.', 'Glue the long walls to the base and then the short ones.', 'Glue the small rectangle under the lid so the lid does not slide.']],
    versions: (mm) => [[160, 110, 60], [100, 80, 40]].map(([w, d, h]) => [one(w!, d!, 2), one(w! - 2 * mm - 2, d! - 2 * mm - 2), one(w!, h!, 2), one(d! - 2 * mm, h!, 2)]),
  },
  {
    slug: 'signs', purposes: ['sell'], words: 'cartel letrero promo sign label',
    title: ['Carteles para tu puesto', 'Signs for your market stand'], how: ['Precios, promociones o tu marca a la vista.', 'Prices, special offers or your brand where people can see them.'],
    steps: [['Cortá los carteles.', 'Pintá el fondo y esperá a que seque para pintar el texto.', 'Apoyalos en un soporte o contra lo que vendés.'], ['Cut the signs.', 'Paint the background and let it dry before you paint the text.', 'Put them in a holder or lean them against what you sell.']],
    versions: () => [[one(200, 140, 3)], [one(150, 100, 3)], [one(120, 80, 2)]],
  },
  {
    slug: 'frame', only: THIN, purposes: ['gift', 'home'], words: 'portarretrato portaretrato marco foto retrato recuerdo frame photo picture portrait',
    title: ['Portarretrato', 'Photo frame'], how: ['Para una foto de 15 × 10 cm o de 13 × 9.', 'For a 15 × 10 cm photo or a 13 × 9 one.'],
    steps: [['Cortá el fondo, las cuatro tiras y el pie.', 'Pegá las tiras sobre el fondo y dejá sin pegar la de arriba porque por ahí entra la foto.', 'Pegá el pie atrás un poco inclinado.'], ['Cut the back, the four strips and the stand.', 'Glue the strips to the back but leave the top one unglued because the photo goes in there.', 'Glue the stand to the back at a slight angle.']],
    versions: () => [[one(190, 140), one(190, 25, 2), one(90, 25, 2), one(100, 60)], [one(170, 130), one(170, 25, 2), one(80, 25, 2), one(90, 50)]],
  },
  {
    slug: 'display', purposes: ['sell'], words: 'exhib vidriera vitrina escalon mostrador planta maceta display showcase counter riser stand plant',
    title: ['Escalones para exhibir', 'Three display stands'], how: ['Tres alturas para que se vea todo lo que vendés.', 'Three heights so people can see everything you sell.'],
    steps: [['Cortá las tres tapas y los seis lados.', 'Pegá dos lados iguales debajo de cada tapa.', 'Ponelos del más bajo al más alto. Son para cosas livianas.'], ['Cut the three tops and the six sides.', 'Glue two sides of the same height under each top.', 'Arrange them from lowest to highest. Use them only for light objects.']],
    versions: () => [[one(180, 80, 3), one(80, 120, 2), one(80, 80, 2), one(80, 40, 2)], [one(120, 60, 3), one(60, 90, 2), one(60, 60, 2), one(60, 30, 2)]],
  },
  {
    slug: 'clock', only: THIN, purposes: ['home', 'gift', 'sell'], words: 'reloj clock escritorio desk oficina office',
    title: ['Reloj de pared', 'Wall clock'], how: ['Un cuadrado, doce marcas y una máquina de reloj que se compra aparte.', 'A square, twelve marks and a clock mechanism that you buy separately.'],
    steps: [['Cortá el cuadrado y hacé un agujero en el centro para el eje.', 'Pintá o pegá las doce marcas.', 'Poné la máquina atrás y las agujas adelante.'], ['Cut the square and make a hole in the middle for the shaft.', 'Paint the twelve marks or glue them on.', 'Put the mechanism on the back and the hands on the front.']],
    versions: () => [[one(250, 250)], [one(200, 200)], [one(150, 150)]],
  },
  {
    slug: 'phone-stand', only: THIN, purposes: ['study', 'home', 'gift'], words: 'celular telefono movil soporte atril phone mobile stand escritorio desk oficina office',
    title: ['Soporte para el celular', 'Phone stand'], how: ['Lo sostiene inclinado mientras estudiás o cocinás.', 'It holds your phone at an angle while you study or cook.'],
    steps: [['Cortá las cuatro partes. La de 110 × 40 mm se parte en diagonal y de ahí salen los dos apoyos.', 'Pegá los apoyos a la base y el respaldo encima.', 'Pegá el tope adelante para que no se resbale.'], ['Cut the four parts. Cut the 110 × 40 mm one in half from corner to corner to make the two supports.', 'Glue the supports to the base. Then glue the back panel onto them.', 'Glue the small strip in front so that the phone does not slip.']],
    versions: () => [[one(80, 120), one(80, 90), one(80, 20), one(110, 40)]],
  },
  {
    slug: 'tags', only: THIN, purposes: ['sell', 'gift'], words: 'etiqueta llavero aro pendiente dije medalla souvenir marcador adorno navidad tag keyring keychain earring charm medal ornament christmas bookmark',
    title: ['Etiquetas o llaveros', 'Tags or keychains'], how: ['Salen muchos de una pieza chica. Sirven para vender o para un regalo.', 'You get many from one small piece. Sell them or give them as gifts.'],
    steps: [['Cortá los rectángulos y redondeá las esquinas.', 'Hacé un agujero de 4 mm cerca de un borde.', 'Pintá el diseño y pasá el cordón o la argolla.'], ['Cut the rectangles and round the corners.', 'Make a 4 mm hole near one edge.', 'Paint the design and add the cord or the ring.']],
    versions: () => [10, 6, 3].map((count) => [one(60, 40, count)]),
  },
  {
    slug: 'tangram', purposes: ['play', 'gift', 'study'], words: 'tangram rompecabeza encastre didactic puzzle',
    title: ['Tangram', 'Tangram'], how: ['Un cuadrado que se parte en 7 piezas para armar figuras.', 'One square cut into 7 pieces that you arrange into shapes.'],
    steps: [['Cortá el cuadrado y marcá las 7 piezas.', 'Cortalas con cortes rectos y lijá bien los bordes.', 'Pintá cada una de un color. No es para menores de 3 años porque tiene partes chicas.'], ['Cut the square and mark the 7 pieces.', 'Cut them out with straight cuts and sand the edges well.', 'Paint each one a different color. It is not for children under 3 because it has small parts.']],
    versions: () => [[one(160, 160)], [one(120, 120)], [one(90, 90)]],
  },
  {
    slug: 'panels', purposes: ['home', 'gift'], words: 'cuadro panel pared deco pintura arte wall decor art paint picture',
    title: ['Dos paneles decorativos', 'Two decorative panels'], how: ['Colgalos juntos con el mismo dibujo partido en dos.', 'Hang them together with one drawing split in two.'],
    steps: [['Cortá los dos paneles.', 'Ponelos juntos y pintá un solo dibujo sobre los dos.', 'Colgalos con un dedo de separación.'], ['Cut the two panels.', 'Put them together and paint one drawing across both.', 'Hang them a finger’s width apart.']],
    versions: () => [[one(300, 200, 2)], [one(180, 130, 2)], [one(120, 90, 2)]],
  },
  {
    slug: 'bookends', only: ['eucalyptus'], purposes: ['study', 'home', 'gift'], words: 'libro sujetalibro biblioteca book bookend library escritorio desk',
    title: ['Sujetalibros', 'Bookends'], how: ['Dos escuadras de madera para que los libros no se caigan.', 'Two L-shaped wooden supports that keep the books from falling over.'],
    steps: [['Cortá las cuatro partes.', 'Uní cada par en L con cola y dos tornillos.', 'Pegá fieltro debajo para que no se corran.'], ['Cut the four parts.', 'Join each pair in an L shape with glue and two screws.', 'Stick felt underneath so that they do not slide.']],
    versions: () => [[one(150, 120, 2), one(100, 120, 2)], [one(120, 90, 2), one(80, 90, 2)]],
  },
  {
    slug: 'relief', purposes: ['home', 'gift', 'study'], words: 'relieve cuadro papel capa arte deco relief layer paper art decor picture',
    title: ['Cuadro en relieve', 'Layered paper art'], how: ['Capas de papel que aprovechan recortes.', 'Layers of paper that make good use of scraps.'],
    steps: [['Recortá las capas en papeles que tengas.', 'Pegalas de atrás hacia adelante con cartón entre medio.', 'Colgalo o apoyalo.'], ['Cut the layers from paper you already have.', 'Glue them from back to front with cardboard in between.', 'Hang it or lean it against a wall.']],
    versions: () => [],
  },
  {
    slug: 'painted-sign', purposes: ['sell', 'home'], words: 'cartel letrero nombre marca logo bar cafe sign name brand',
    title: ['Cartel pintado', 'Painted sign'], how: ['El nombre de tu negocio o lo que quieras decir.', 'The name of your business or whatever you want to say.'],
    steps: [['Lijá suave y pintá el fondo.', 'Marcá las letras con lápiz y una regla.', 'Pintalas y protegelo con laca al agua.'], ['Sand it lightly and paint the background.', 'Draw the letters with a pencil and a ruler.', 'Paint them and protect the sign with water-based varnish.']],
    versions: () => [],
  },
  {
    slug: 'photos', purposes: ['home', 'gift', 'study'], words: 'foto mural recuerdo inspiracion moodboard panel photo memory',
    title: ['Panel de fotos', 'Photo board'], how: ['Fotos o referencias de un proyecto siempre a la vista.', 'Photos or reference pictures for a project always in view.'],
    steps: [['Limpiá la pieza y lijá los bordes.', 'Probá el orden sin pegar.', 'Sujetá las fotos con cinta removible.'], ['Clean the piece and sand the edges.', 'Arrange the photos before you attach them.', 'Attach the photos with removable tape.']],
    versions: () => [],
  },
  {
    slug: 'notebook', only: SHEETS, purposes: ['study', 'gift', 'sell'], words: 'cuaderno libreta anotador agenda apunte notebook notepad journal planner',
    title: ['Cuaderno cosido', 'Sewn notebook'], how: ['Diez hojas dobladas al medio y una tapa de color.', 'Ten sheets folded in half and a colored cover.'],
    steps: [['Poné una hoja de color debajo de las diez. Esa es la tapa.', 'Doblalas todas juntas al medio.', 'Hacé cinco agujeros en el doblez y coselos con hilo.'], ['Put a colored sheet under the ten. That is the cover.', 'Fold them all in half together.', 'Make five holes along the fold and sew through them with thread.']],
    versions: () => [],
  },
  {
    slug: 'templates', only: SHEETS, cuts: true, purposes: ['study', 'sell'], words: 'plantilla molde patron template pattern stencil',
    title: ['Plantillas para cortar', 'Cutting templates'], how: ['Dibujá las partes en papel antes de tocar la placa. Así entran más y sobra menos.', 'Draw the parts on paper before you cut the board. That way more parts fit and less is left over.'],
    steps: [['Dibujá o imprimí cada parte a tamaño real.', 'Ponelas sobre la placa lo más juntas que puedas.', 'Sujetalas con cinta y cortá por la línea.'], ['Draw or print each part at full size.', 'Lay them on the board as close together as you can.', 'Tape them in place and cut along the lines.']],
    versions: () => [],
  },
  {
    slug: 'envelopes', only: SHEETS, purposes: ['gift', 'sell'], words: 'sobres carta invitacion envelope letter invitation',
    title: ['Sobres', 'Envelopes'], how: ['Cada uno se hace con una hoja y solo lleva dobleces y pegamento.', 'Each one is made from one sheet and only needs folds and glue.'],
    steps: [['Doblá los dos costados hacia el centro.', 'Doblá la parte de abajo y pegala sobre los costados.', 'Doblá las dos esquinas de arriba en punta. Bajá esa punta para hacer la tapa.'], ['Fold both sides toward the middle.', 'Fold the bottom up and glue it over the sides.', 'Fold the two top corners into a point. Then fold that point down to make the flap.']],
    versions: () => [],
  },
  {
    slug: 'folded-box', only: SHEETS, purposes: ['gift', 'home', 'play'], words: 'caja cajita origami papiroflexia box folded',
    title: ['Cajita doblada', 'Folded box'], how: ['Un cuadrado de papel que se dobla sin pegamento.', 'A square of paper that you fold without glue.'],
    steps: [['Cortá el cuadrado, marcá las dos diagonales y llevá las cuatro puntas al centro.', 'Doblá cada lado hasta el centro. Marcá bien y desdoblalo.', 'Abrí dos puntas opuestas y levantá los otros dos costados. Doblá las puntas hacia adentro hasta el centro.'], ['Cut the square, crease both diagonals and bring the four corners to the middle.', 'Fold each side to the middle. Crease it well and unfold it.', 'Open two opposite corners and lift the other two sides. Fold the corners over them and back to the middle.']],
    versions: () => [[one(190, 190)], [one(150, 150)]],
  },
  {
    slug: 'pennants', only: SHEETS, purposes: ['gift', 'home', 'sell'], words: 'guirnalda banderin garland pennant bunting flag',
    title: ['Guirnalda de banderines', 'String of paper flags'], how: ['Cuatro banderines por hoja y un hilo.', 'Four small flags from each sheet plus a string.'],
    steps: [['Cortá los rectángulos y después cada uno en punta.', 'Decoralos.', 'Doblá el borde de arriba sobre el hilo y pegalo.'], ['Cut the rectangles. Then cut one end of each into a point.', 'Decorate them.', 'Fold the top edge over the string and glue it.']],
    versions: () => [[one(90, 130, 4)], [one(90, 130, 2)]],
  },
  {
    slug: 'stone-coasters', only: STONE, purposes: ['gift', 'home', 'sell'], words: 'posavaso apoyavaso taza cafe coaster mug cup',
    title: ['Posavasos', 'Coasters'], how: ['Fríos al tacto y fáciles de limpiar.', 'Cool to the touch and easy to clean.'],
    steps: [['Pedí en el taller que corten los cuadrados.', 'Suavizá los bordes con lija al agua mojada.', 'Pintá tu diseño y pegá fieltro debajo.'], ['Ask the workshop to cut the squares.', 'Smooth the edges with wet sandpaper.', 'Paint your design and glue felt underneath.']],
    versions: () => [6, 4, 2].map((count) => [one(90, 90, count)]),
  },
  {
    slug: 'house-number', only: STONE, purposes: ['home', 'gift', 'sell'], words: 'numero number plaque',
    title: ['Número para la puerta', 'House number'], how: ['El número de tu casa o el nombre de tu negocio.', 'The number of your house or the name of your business.'],
    steps: [['Pedí en el taller que corten la placa.', 'Marcá el número con una plantilla y pintalo con esmalte para exterior.', 'Fijala con el adhesivo que te indique el comercio para esa pared.'], ['Ask the workshop to cut the plaque.', 'Mark the number with a stencil and paint it with outdoor enamel.', 'Fix it with the adhesive the shop recommends for that wall.']],
    versions: () => [[one(300, 170)], [one(200, 110)], [one(150, 85)]],
  },
  {
    slug: 'plant-base', only: STONE, purposes: ['home', 'gift'], words: 'planta plants maceta pot',
    title: ['Base para plantas', 'Base for a plant pot'], how: ['El agua no mancha el piso ni el mueble.', 'Water does not stain the floor or the furniture.'],
    steps: [['Elegí una maceta más chica que la base.', 'Pegá cuatro topes de goma debajo.', 'Apoyá la maceta en el centro.'], ['Choose a pot smaller than the base.', 'Glue four rubber feet underneath.', 'Put the pot in the middle.']],
    versions: () => [[one(200, 200, 2)], [one(200, 200)], [one(150, 150)]],
  },
  {
    slug: 'show-base', only: STONE, purposes: ['sell', 'home'], words: 'exhib display jabon joya soap jewel',
    title: ['Base para mostrar', 'Display base'], how: ['Lo que vendés se luce más sobre una base lisa.', 'What you sell stands out on a smooth base.'],
    steps: [['Limpiá la pieza con agua y jabón neutro.', 'Pegá fieltro debajo para que no raye.', 'Poné encima tres o cuatro productos.'], ['Clean the piece with water and mild soap.', 'Glue felt underneath so it does not scratch.', 'Put three or four products on top.']],
    versions: () => [],
  },
]
export const SLUGS = WRITTEN.map((idea) => idea.slug)

/** What each material is worked with. */
export const TOOLS: Record<string, Both> = {
  mdf: ['Láser, caladora o sierra. Lija fina y cola vinílica. Usá mascarilla. El polvo de MDF no se respira.', 'Laser cutter, jigsaw or saw. Fine sandpaper and white glue. Wear a dust mask. Do not breathe in MDF dust.'],
  eucalyptus: ['Sierra o caladora. Lija y cola para madera. Con 15 mm ayudan los tornillos.', 'Saw or jigsaw. Sandpaper and wood glue. Screws help with boards 15 mm thick.'],
  greyboard: ['Trincheta y regla de metal. Cortá en varias pasadas. Cola vinílica.', 'Craft knife and metal ruler. Cut in several light passes. White glue.'],
  acrylic: ['Láser o cortador de acrílico con regla. Adhesivo para acrílico. Quitale el papel protector al final.', 'Laser cutter or an acrylic scoring knife with a ruler. Glue made for acrylic. Take the protective film off last.'],
  ceramic: ['Los cortes los hace el taller con agua porque el polvo es dañino. Lija al agua y fieltro adhesivo.', 'The workshop cuts it with water because the dust is harmful. Wet sandpaper and adhesive felt.'],
  marble: ['Los cortes los hace el taller con agua porque el polvo es dañino. Pesa bastante. Lija al agua y fieltro adhesivo.', 'The workshop cuts it with water because the dust is harmful. It is heavy. Wet sandpaper and adhesive felt.'],
  [PAPER]: ['Tijera o trincheta, regla y pegamento. Aguja e hilo para el cuaderno.', 'Scissors or a craft knife, a ruler and glue. A needle and thread for the notebook.'],
}
/** What each material is for and how it behaves, and what we show first of all that can be made with it. */
export const USES: Record<string, { good: Both; care: Both; first: string[] }> = {
  mdf: {
    good: ['Para organizadores, cajas y relojes.', 'For desk organizers, boxes and clocks.'], first: ['organizer', 'box', 'clock', 'model-base'],
    care: ['Se corta con láser y se pinta bien. El agua lo hincha.', 'You can cut it with a laser and it is easy to paint. Water makes it swell.'],
  },
  eucalyptus: {
    good: ['Para sujetalibros, posavasos y carteles.', 'For bookends, coasters and signs.'], first: ['bookends', 'coasters', 'painted-sign', 'display'],
    care: ['Es firme y se puede atornillar. Con barniz dura más.', 'It is strong and you can use screws in it. Varnish makes it last longer.'],
  },
  greyboard: {
    good: ['Para maquetas, cajas y portarretratos.', 'For scale models, boxes and photo frames.'], first: ['model-base', 'box', 'frame', 'organizer'],
    care: ['Se corta con trincheta. La humedad lo arruina.', 'You can cut it with a craft knife. Moisture ruins it.'],
  },
  acrylic: {
    good: ['Para carteles, llaveros y soportes.', 'For signs, keychains and phone stands.'], first: ['signs', 'tags', 'phone-stand', 'clock'],
    care: ['Deja pasar la luz y se limpia con un paño húmedo. Se raya con facilidad.', 'It lets light through and you can clean it with a damp cloth. It scratches easily.'],
  },
  ceramic: {
    good: ['Para posavasos, números de casa y bases.', 'For coasters, house numbers and plant bases.'], first: ['stone-coasters', 'house-number', 'plant-base', 'show-base'],
    care: ['No le hace nada el agua. Se rompe si se cae.', 'Water does it no harm. It breaks if you drop it.'],
  },
  marble: {
    good: ['Para bases, posavasos y números de casa.', 'For display bases, coasters and house numbers.'], first: ['show-base', 'stone-coasters', 'house-number', 'plant-base'],
    care: ['Es pesado y muy firme. El limón y el vinagre lo manchan.', 'It is heavy and very strong. Lemon and vinegar stain it.'],
  },
  [PAINT]: {
    good: ['Para pintar muebles, maquetas y paredes.', 'For painting furniture, scale models and walls.'], first: [],
    care: ['Cada persona se lleva su parte en un envase cerrado. Guardala lejos del sol.', 'Each person takes their part in a closed pot. Keep it out of the sun.'],
  },
  [PAPER]: {
    good: ['Para imprimir y para cuadernos, sobres y plantillas.', 'For printing and for notebooks, envelopes and templates.'], first: ['notebook', 'envelopes', 'templates', 'pennants'],
    care: ['Guardalas en un lugar seco. La humedad ondula las hojas.', 'Keep the paper somewhere dry. Moisture makes it curl.'],
  },
}
const thickness = (material: string) => MATERIALS.find((m) => m.id === material)?.mm ?? 3
export const suits = (idea: Pick<Written, 'only'>, material: string) => (idea.only ? idea.only.includes(material) : material !== PAPER && material !== PAINT && !STONE.includes(material))
/** The materials that are worked in the same way, and so share their ideas. */
const alikeTo = (material: string) => (material === PAPER ? SHEETS : STONE.includes(material) ? STONE : [...THIN, 'eucalyptus'])
export const suitsAlike = (idea: Pick<Written, 'only'>, material: string) => alikeTo(material).some((one) => suits(idea, one))
/** Two parts of the same size are one line in the list. */
const joined = (pieces: Piece[]) => pieces.reduce<Piece[]>((list, piece) => {
  const same = list.find((other) => other.w === piece.w && other.h === piece.h)
  return same ? list.map((other) => (other === same ? { ...same, count: same.count + piece.count } : other)) : [...list, piece]
}, [])
/** One of ours, for this material. */
export const forMaterial = ({ slug, title, how, steps, cuts, versions }: Written, material: string): Idea => ({ slug, title, how, steps, cuts, versions: versions(thickness(material)).map(joined) })

/** What the AI answers, or what our server passes on. Anything with another shape is left out. */
export function readIdeas(answer: unknown): Idea[] {
  const list = Array.isArray(answer) ? answer : (answer as { ideas?: unknown } | null)?.ideas
  if (!Array.isArray(list)) return []
  const short = (value: unknown, most: number): value is string => typeof value === 'string' && value.trim() !== '' && value.length <= most
  return list.flatMap((one): Idea[] => {
    if (one?.ai) return [one as Idea] // already read by our server
    const { titleEs, titleEn, howEs, howEn, pieces, like } = one ?? {}
    if (!short(titleEs, 60) || !short(titleEn, 60) || !short(howEs, 200) || !short(howEn, 200)) return []
    if (!Array.isArray(pieces) || pieces.length > 6) return []
    const parts = pieces.map((p) => ({ w: p?.w, h: p?.h, count: p?.count }))
    return [{ ai: true, title: [titleEs, titleEn], how: [howEs, howEn], versions: parts.length ? [parts] : [], ...(SLUGS.includes(like) && { slug: like }) }]
  })
}

/** The finished thing, if there is a picture of it in this material. */
export function pictureFile({ slug }: Idea, material: string): string | undefined {
  const written = WRITTEN.find((idea) => idea.slug === slug)
  return written && suits(written, material) ? `/ideas/${slug}-${material}.webp` : undefined
}

export interface Proposal { idea: Idea; pieces: Piece[]; placed: Placed[] }

/** Narrower than this it is a strip, and there is nothing to paint or to show on it. */
const LEAST = 40
/** The biggest version whose parts really fit in this sheet (rule I1). */
export function fitIn(idea: Idea, sheet: Size, noCuts: boolean): Proposal | undefined {
  if (noCuts && (idea.versions.length || idea.cuts)) return
  if (!idea.versions.length) return Math.min(sheet.w, sheet.h) < LEAST ? undefined : { idea, pieces: [], placed: [] }
  for (const pieces of idea.versions) {
    const placed = pack(pieces, true, sheet)
    if (placed) return { idea, pieces, placed }
  }
}

/** A few finished things that fit in this piece, for next to the material itself (rule I8). */
export function examples(material: string, sheet: Size, most: number): Proposal[] {
  const { first } = USES[material]!
  const place = ({ slug }: Written) => (first.includes(slug) ? first.indexOf(slug) : first.length)
  const found: Proposal[] = []
  for (const idea of WRITTEN.filter((one) => suits(one, material)).sort((a, b) => place(a) - place(b))) {
    const fits = found.length < most && fitIn(forMaterial(idea, material), sheet, false)
    if (fits) found.push(fits)
  }
  return found
}

export const list = (names: string[], and: string) => names.join(', ').replace(/, ([^,]*)$/, ` ${and} $1`)
/** What it is for. In a small piece, only what they see: nothing is promised that does not fit. */
export function goodFor(material: string, shown: Proposal[]): Both {
  const { good, first } = USES[material]!
  if (!first.length) return good
  if (first.slice(0, 3).every((slug, i) => shown[i]?.idea.slug === slug)) return good
  if (!shown.length) return ['Es muy angosta para nuestras ideas.', 'It is too narrow for our ideas.']
  const [es, en] = ([0, 1] as const).map((n) => shown.map(({ idea }) => idea.title[n].toLowerCase()))
  return [`Alcanza para ${list(es!, 'y')}.`, `Big enough for ${list(en!, 'and')}.`]
}

/** The smallest sheet its smallest version needs, in steps of 10 mm. */
export function needs(idea: Idea): Size | undefined {
  const pieces = idea.versions.at(-1)
  if (!pieces) return { w: LEAST, h: LEAST }
  let best: Size | undefined
  for (let w = 100; w <= 700; w += 10)
    for (let h = Math.ceil(w / 20) * 10; h <= w; h += 10) // no longer than twice its width, like the sheets people have
      if ((!best || w * h < best.w * best.h) && pack(pieces, true, { w, h })) best = { w, h }
  return best
}

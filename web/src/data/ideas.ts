import { pack, type Piece, type Placed, type Size } from '../layout/pack'
import { MATERIALS } from './offers'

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
  /** The steps in a material that is not worked like the others: stone, glass, metal and plastic take other tools, glue and paint. */
  own?: Record<string, [string[], string[]]>
  purposes: Purpose[]
  /** What people call it, in both languages and without accents. A part of a word is enough. */
  words: string
  /** What people keep in it, or where it goes. It counts only when they do not ask for that very thing: a bathroom shelf is not a base for soap. */
  holds?: string
  /** The materials it can be made of. */
  only: string[]
  /** `mm` is the thickness: the parts that go between others are that much shorter. */
  versions: (mm: number) => Piece[][]
}

const THIN = ['mdf', 'greyboard', 'acrylic']
/** What most ideas are made of. The boards for building only suit some of them, and each idea names them. */
const BOARDS = ['mdf', 'eucalyptus', 'greyboard', 'acrylic']
/** No saw at home cuts these, so most of their ideas are their own, and all start at the workshop. */
const STONE = ['ceramic', 'marble', 'fibercement', 'granite']
/** Only the glass shop cuts it, so the first step of its ideas is always to ask for that. */
const GLASS = ['glass']
/** The workshop cuts it with a guillotine and leaves sharp edges, so its steps say to file them. */
const METAL = ['aluminium']
/** Cut with a craft knife like cardboard, and never with a laser: it gives off chlorine and hydrogen chloride. */
const PVC = ['pvc']
/**
 * Sewn, riveted or glued, and never sawn. Two of them are plastic and are not heated, and none of the last three goes in a laser cutter. Read in:
 * - denim: https://sewingsociety.com/tips-for-sewing-denim
 * - faux leather and leather, whose needle holes stay: https://shopwonderfil.com/sewing-leather-vinyl-cork
 * - tarpaulin: https://www.derflex.com/how-to-sew-tarp-fabric.html and https://www.derflex.com/cutting-pvc-tarp-fabric.html
 * - leather by hand: https://www.leatherhouse.eu/saddle-stitch-sewing-leather-by-hand
 */
const SOFT = ['denim', 'fauxleather', 'tarp', 'leather']
const one = (w: number, h: number, count = 1): Piece => ({ w, h, count })
/** Glue needs a rough face and time to hold polished stone, so the workshop does that too. */
const STONE_BOOKENDS: [string[], string[]] = [['Pedí en el taller que corten las cuatro partes y peguen cada par en L.', 'Suavizá los bordes con lija al agua mojada.', 'Pegá fieltro debajo para que no se corran ni rayen el mueble.'], ['Ask the workshop to cut the four parts and glue each pair in an L shape.', 'Smooth the edges with wet sandpaper.', 'Stick felt underneath so that they do not slide or scratch the furniture.']]
/** A pin leaves its hole for ever in what does not close up again, and short stitches tear it like paper. */
const CLIPS: Both = ['Usá puntada larga y sujetá con clips porque los alfileres dejan agujeros.', 'Use long stitches and hold it with clips because pins leave holes.']
const BY_HAND: Both = ['Marcá los agujeros a 4 mm del borde con un punzón sobre una tabla y cosé a mano con hilo encerado y dos agujas.', 'Punch the holes 4 mm from the edge with an awl over a board and sew by hand with waxed thread and two needles.']

export const WRITTEN: Written[] = [
  {
    slug: 'model-base', only: [...BOARDS, 'melamine', ...PVC], purposes: ['study'], words: 'maqueta arquitectura edificio casita terreno topograf entrega model architect building landscape terrain base',
    title: ['Base para maqueta', 'Base for a scale model'], how: ['Una hoja A3, A4 o A5 para apoyar tu maqueta.', 'An A3, A4 or A5 base for your scale model.'],
    steps: [['Cortá la base a la medida.', 'Marcá con lápiz dónde va cada volumen.', 'Pegá la maqueta de abajo hacia arriba.'], ['Cut the base to size.', 'Use a pencil to mark where each block goes.', 'Glue the model from the bottom up.']],
    own: {
      acrylic: [['Cortá la base a la medida y sacale el papel protector.', 'Marcá con fibra al agua dónde va cada volumen.', 'Pegá la maqueta de abajo hacia arriba con cinta doble faz o adhesivo para acrílico.'], ['Cut the base to size and peel off the protective film.', 'Use a washable marker to mark where each block goes.', 'Stick the model on from the bottom up with double-sided tape or acrylic adhesive.']],
      pvc: [['Cortá la base con trincheta y regla de metal.', 'Marcá con lápiz dónde va cada volumen.', 'Pegá la maqueta de abajo hacia arriba con un adhesivo que sirva para PVC.'], ['Cut the base with a craft knife and a metal ruler.', 'Use a pencil to mark where each block goes.', 'Glue the model from the bottom up with an adhesive that works on PVC.']],
    },
    versions: () => [[one(420, 297)], [one(297, 210)], [one(210, 148)]],
  },
  {
    slug: 'coasters', only: [...BOARDS, 'plywood'], purposes: ['gift', 'home', 'sell'], words: 'posavaso apoyavaso taza cafe coaster mug cup',
    title: ['Juego de posavasos', 'Set of coasters'], how: ['Van debajo de la taza y cuidan la mesa.', 'They go under the mug and protect the table.'],
    steps: [['Cortá los cuadrados y redondeá las esquinas.', 'Lijá los bordes.', 'Pintá tu diseño. Cuando seque pasales laca al agua a las dos caras y a los bordes.'], ['Cut the squares and round the corners.', 'Sand the edges.', 'Paint your design. Once it is dry, put water-based varnish on both sides and on the edges.']],
    own: {
      acrylic: [['Cortá los cuadrados y redondeá las esquinas con lija.', 'Suavizá los bordes con lija al agua mojada.', 'Sacá el papel protector y pintá tu diseño con marcadores de pintura acrílica.'], ['Cut the squares and round the corners with sandpaper.', 'Smooth the edges with wet sandpaper.', 'Peel off the protective film and draw your design with acrylic paint markers.']],
    },
    versions: () => [6, 4, 2].map((count) => [one(90, 90, count)]),
  },
  {
    slug: 'organizer', only: [...THIN, ...PVC], purposes: ['study', 'home', 'gift'], words: 'organiza organize escritorio oficina office lapic portalapic birome utiles orden desk pencil pen stationery tidy', holds: 'cuaderno libreta agenda apunte notebook notepad journal planner',
    title: ['Organizador de escritorio', 'Desk organizer'], how: ['Lápices de un lado y cuadernos del otro.', 'Pencils on one side and notebooks on the other.'],
    steps: [['Cortá la base, el fondo, el frente y los tres lados cortos.', 'Probá todo sin pegar.', 'Pegá primero el fondo y después los lados. El frente va al final.'], ['Cut the base, the back, the front and the three short sides.', 'Check that everything fits before you glue it.', 'Glue the back first and then the sides. The front goes last.']],
    own: {
      acrylic: [['Cortá la base, el fondo, el frente y los tres lados cortos.', 'Sacá el papel protector y probá todo sin pegar.', 'Pegá primero el fondo y después los lados con adhesivo para acrílico. El frente va al final.'], ['Cut the base, the back, the front and the three short sides.', 'Peel off the protective film and check that everything fits before you glue it.', 'Glue the back first and then the sides with acrylic adhesive. The front goes last.']],
      pvc: [['Cortá la base, el fondo, el frente y los tres lados cortos con trincheta y regla de metal.', 'Probá todo sin pegar.', 'Pegá primero el fondo y después los lados con adhesivo para PVC. El frente va al final.'], ['Cut the base, the back, the front and the three short sides with a craft knife and a metal ruler.', 'Check that everything fits before you glue it.', 'Glue the back first and then the sides with PVC adhesive. The front goes last.']],
    },
    versions: (mm) => [[200, 100, 100, 50], [140, 80, 80, 40]].map(([w, d, back, low]) => [one(w!, d!), one(w!, back!), one(w!, low!), one(d! - 2 * mm, low!, 3)]),
  },
  {
    slug: 'box', only: [...THIN, ...PVC], purposes: ['gift', 'home', 'sell'], words: 'caja cajita cofre estuche joyero alhajero souvenir guardar envase packag box chest case jewel storage store', holds: 'juguete toy',
    title: ['Caja con tapa', 'Box with a lid'], how: ['Para regalar, guardar o entregar lo que vendés.', 'For gifts, for storage or to pack what you sell.'],
    steps: [['Cortá la base, la tapa, las cuatro paredes y el rectángulo que va debajo de la tapa.', 'Pegá las paredes largas y después las cortas.', 'Pegá el rectángulo debajo de la tapa para que no se corra.'], ['Cut the base, the lid, the four walls and the rectangle that goes under the lid.', 'Glue the long walls to the base and then the short ones.', 'Glue the rectangle under the lid so the lid does not slide.']],
    own: {
      acrylic: [['Cortá la base, la tapa, las cuatro paredes y el rectángulo que va debajo de la tapa.', 'Sacá el papel protector. Pegá las paredes largas y después las cortas con adhesivo para acrílico.', 'Pegá el rectángulo debajo de la tapa para que no se corra.'], ['Cut the base, the lid, the four walls and the rectangle that goes under the lid.', 'Peel off the protective film. Glue the long walls to the base and then the short ones with acrylic adhesive.', 'Glue the rectangle under the lid so the lid does not slide.']],
      pvc: [['Cortá la base, la tapa, las cuatro paredes y el rectángulo que va debajo de la tapa con trincheta y regla de metal.', 'Pegá las paredes largas y después las cortas con adhesivo para PVC.', 'Pegá el rectángulo debajo de la tapa para que no se corra.'], ['Cut the base, the lid, the four walls and the rectangle that goes under the lid with a craft knife and a metal ruler.', 'Glue the long walls to the base and then the short ones with PVC adhesive.', 'Glue the rectangle under the lid so the lid does not slide.']],
    },
    versions: (mm) => [[160, 110, 60], [100, 80, 40]].map(([w, d, h]) => [one(w!, d!, 2), one(w! - 2 * mm - 2, d! - 2 * mm - 2), one(w!, h!, 2), one(d! - 2 * mm, h!, 2)]),
  },
  {
    slug: 'signs', only: [...BOARDS, ...PVC], purposes: ['sell'], words: 'cartel letrero promo sign label',
    title: ['Carteles para tu puesto', 'Signs for your market stand'], how: ['Precios, promociones o tu marca a la vista.', 'Prices, special offers or your brand where people can see them.'],
    steps: [['Cortá los carteles.', 'Pintá el fondo y esperá a que seque para pintar el texto.', 'Apoyalos en un soporte o contra lo que vendés. Guardalos si llueve.'], ['Cut the signs.', 'Paint the background and let it dry before you paint the text.', 'Put them in a holder or lean them against what you sell. Put them away if it rains.']],
    own: {
      acrylic: [['Cortá los carteles y sacales el papel protector.', 'Lijá suave donde vas a pintar. Pintá el fondo con pintura acrílica y esperá a que seque para pintar el texto.', 'Apoyalos en un soporte o contra lo que vendés.'], ['Cut the signs and peel off the protective film.', 'Sand lightly where you are going to paint. Paint the background with acrylic paint and let it dry before you paint the text.', 'Put them in a holder or lean them against what you sell.']],
      pvc: [['Cortá los carteles con trincheta y regla de metal.', 'Lijá suave y pintá el fondo con acrílico. Esperá a que seque para pintar el texto.', 'Apoyalos en un soporte o contra lo que vendés.'], ['Cut the signs with a craft knife and a metal ruler.', 'Sand lightly and paint the background with acrylic paint. Let it dry before you paint the text.', 'Put them in a holder or lean them against what you sell.']],
    },
    versions: () => [[one(200, 140, 3)], [one(150, 100, 3)], [one(120, 80, 2)]],
  },
  {
    slug: 'frame', only: [...THIN, ...PVC], purposes: ['gift', 'home'], words: 'portarretrato portaretrato marco foto retrato recuerdo frame photo picture portrait',
    title: ['Portarretrato', 'Photo frame'], how: ['Para una foto de 15 × 10 cm o de 13 × 9.', 'For a 15 × 10 cm photo or a 13 × 9 one.'],
    steps: [['Cortá el fondo, las cuatro tiras y el pie.', 'Pegá las tiras sobre el fondo solo en el borde de afuera. En la de arriba pegá solo las dos puntas porque por ahí entra la foto.', 'Pegá el pie atrás un poco inclinado.'], ['Cut the back, the four strips and the stand.', 'Glue the strips to the back only along their outer edge. Glue only the two ends of the top one because the photo goes in there.', 'Glue the stand to the back at a slight angle.']],
    own: {
      acrylic: [['Cortá el fondo, las cuatro tiras y el pie. Sacales el papel protector.', 'Pegá las tiras sobre el fondo con adhesivo para acrílico solo en el borde de afuera. En la de arriba pegá solo las dos puntas porque por ahí entra la foto.', 'Pegá el pie atrás un poco inclinado.'], ['Cut the back, the four strips and the stand. Peel off the protective film.', 'Glue the strips to the back with acrylic adhesive only along their outer edge. Glue only the two ends of the top one because the photo goes in there.', 'Glue the stand to the back at a slight angle.']],
      pvc: [['Cortá el fondo, las cuatro tiras y el pie con trincheta y regla de metal.', 'Pegá las tiras sobre el fondo con adhesivo para PVC solo en el borde de afuera. En la de arriba pegá solo las dos puntas porque por ahí entra la foto.', 'Pegá el pie atrás un poco inclinado.'], ['Cut the back, the four strips and the stand with a craft knife and a metal ruler.', 'Glue the strips to the back with PVC adhesive only along their outer edge. Glue only the two ends of the top one because the photo goes in there.', 'Glue the stand to the back at a slight angle.']],
    },
    versions: () => [[one(190, 140), one(190, 25, 2), one(90, 25, 2), one(100, 60)], [one(170, 130), one(170, 25, 2), one(80, 25, 2), one(90, 50)]],
  },
  {
    slug: 'crate', only: ['melamine'], purposes: ['home', 'gift', 'sell'], words: 'cajon caja juguetero baul guardar crate box chest bin storage', holds: 'juguete ropa toy clothes',
    title: ['Cajón para guardar', 'Storage box'], how: ['Una caja abierta para juguetes, ropa o papeles. No es para sentarse.', 'An open box for toys, clothes or papers. Do not sit on it.'],
    steps: [['Cortá el fondo, los dos lados largos y los dos cortos. Tapá con tapacanto los cantos que quedan a la vista.', 'Hacé un agujero fino para cada tornillo y atornillá los lados cortos entre los largos.', 'Atornillá el fondo desde abajo y pegale fieltro para que no raye el piso.'], ['Cut the bottom, the two long sides and the two short ones. Cover the edges that show with edge banding.', 'Drill a thin hole for each screw and screw the short sides between the long ones.', 'Screw the bottom on from below and stick felt under it so that it does not scratch the floor.']],
    versions: (mm) => [[350, 250, 150], [300, 200, 120], [250, 180, 100]].map(([w, d, h]) => [one(w!, d!), one(w!, h!, 2), one(d! - 2 * mm, h!, 2)]),
  },
  {
    slug: 'planter', only: ['plywood', 'osb'], purposes: ['home', 'gift', 'sell'], words: 'jardinera macetero maceta planta suculenta aromatica cajon plant planter pot succulent herb crate', holds: 'huerta garden',
    title: ['Cajón para plantas', 'Plant box'], how: ['Una caja abierta para tus macetas. Cada una va con su plato para que la madera no se moje.', 'An open box for your flower pots. Each one stays in its saucer so the wood does not get wet.'],
    steps: [['Cortá el fondo, los dos lados largos y los dos cortos.', 'Hacé un agujero fino para cada tornillo. Pegá y atornillá los lados sobre el fondo. Los cortos van entre los largos.', 'Poné adentro cada maceta con su plato. No le pongas tierra suelta.'], ['Cut the bottom, the two long sides and the two short ones.', 'Drill a thin hole for each screw. Glue and screw the sides onto the bottom. The short ones go between the long ones.', 'Put each pot inside with its saucer. Do not fill the box with loose soil.']],
    versions: (mm) => [[400, 180, 140], [300, 160, 120], [200, 150, 100]].map(([w, d, h]) => [one(w!, d!), one(w!, h!, 2), one(d! - 2 * mm, h!, 2)]),
  },
  {
    slug: 'display', only: [...BOARDS, 'plywood', 'melamine', 'osb'], purposes: ['sell'], words: 'exhib vidriera vitrina escalon mostrador planta maceta display showcase counter riser stand plant',
    title: ['Escalones para exhibir', 'Three display stands'], how: ['Tres alturas para que se vea todo lo que vendés.', 'Three heights so people can see everything you sell.'],
    steps: [['Cortá las tres tapas y los seis lados.', 'Uní con cola dos lados iguales debajo de cada tapa. En melamina usá también tornillos.', 'Ponelos del más bajo al más alto. Son para cosas livianas.'], ['Cut the three tops and the six sides.', 'Glue two sides of the same height under each top. On melamine use screws too.', 'Arrange them from lowest to highest. Use them only for light objects.']],
    own: {
      acrylic: [['Cortá las tres tapas y los seis lados.', 'Sacá el papel protector y pegá dos lados iguales debajo de cada tapa con adhesivo para acrílico.', 'Ponelos del más bajo al más alto. Son para cosas livianas.'], ['Cut the three tops and the six sides.', 'Peel off the protective film and glue two sides of the same height under each top with acrylic adhesive.', 'Arrange them from lowest to highest. Use them only for light objects.']],
    },
    versions: () => [[one(180, 80, 3), one(80, 120, 2), one(80, 80, 2), one(80, 40, 2)], [one(120, 60, 3), one(60, 90, 2), one(60, 60, 2), one(60, 30, 2)]],
  },
  {
    slug: 'clock', only: THIN, purposes: ['home', 'gift', 'sell'], words: 'reloj clock escritorio desk oficina office',
    title: ['Reloj de pared', 'Wall clock'], how: ['Un cuadrado, doce marcas y una máquina de reloj que se compra aparte.', 'A square, twelve marks and a clock mechanism that you buy separately.'],
    steps: [['Cortá el cuadrado y hacé un agujero en el centro para el eje.', 'Pintá o pegá las doce marcas.', 'Poné la máquina atrás y las agujas adelante. Elegí una máquina que traiga gancho para colgarlo.'], ['Cut the square and make a hole in the middle for the shaft.', 'Paint the twelve marks or glue them on.', 'Put the mechanism on the back and the hands on the front. Choose a mechanism that comes with a hook to hang it.']],
    own: {
      acrylic: [['Cortá el cuadrado. Sujetalo con una prensa sobre una madera y hacé despacio el agujero del centro para el eje.', 'Sacá el papel protector y pintá o pegá las doce marcas.', 'Poné la máquina atrás y las agujas adelante. Elegí una máquina que traiga gancho para colgarlo.'], ['Cut the square. Clamp it onto a scrap of wood and slowly drill the hole in the middle for the shaft.', 'Peel off the protective film. Paint the twelve marks or glue them on.', 'Put the mechanism on the back and the hands on the front. Choose a mechanism that comes with a hook to hang it.']],
    },
    versions: () => [[one(250, 250)], [one(200, 200)], [one(150, 150)]],
  },
  {
    slug: 'phone-stand', only: THIN, purposes: ['study', 'home', 'gift'], words: 'celular telefono movil soporte atril phone mobile stand escritorio desk oficina office',
    title: ['Soporte para el celular', 'Phone stand'], how: ['Lo sostiene inclinado mientras estudiás o cocinás.', 'It holds your phone at an angle while you study or cook.'],
    steps: [['Cortá las cuatro partes. La de 110 × 40 mm se parte en diagonal y de ahí salen los dos apoyos.', 'Pegá los apoyos a la base y el respaldo encima.', 'Pegá el tope adelante para que no se resbale.'], ['Cut the four parts. Cut the 110 × 40 mm one in half from corner to corner to make the two supports.', 'Glue the supports to the base. Then glue the back panel onto them.', 'Glue the small strip in front so that the phone does not slip.']],
    own: {
      acrylic: [['Cortá las cuatro partes. La de 110 × 40 mm se parte en diagonal y de ahí salen los dos apoyos.', 'Sacá el papel protector. Pegá los apoyos a la base y el respaldo encima con adhesivo para acrílico.', 'Pegá el tope adelante para que no se resbale.'], ['Cut the four parts. Cut the 110 × 40 mm one in half from corner to corner to make the two supports.', 'Peel off the protective film. Glue the supports to the base with acrylic adhesive and then glue the back panel onto them.', 'Glue the small strip in front so that the phone does not slip.']],
    },
    versions: () => [[one(80, 120), one(80, 90), one(80, 20), one(110, 40)]],
  },
  {
    slug: 'tags', only: [...THIN, ...PVC, ...METAL], purposes: ['sell', 'gift'], words: 'etiqueta chapita llavero aro pendiente dije medalla souvenir marcador adorno navidad tag label keyring keychain earring charm medal ornament christmas bookmark',
    title: ['Etiquetas o llaveros', 'Tags or keychains'], how: ['Salen muchos de una pieza chica. Sirven para vender o para un regalo.', 'You get many from one small piece. Sell them or give them as gifts.'],
    steps: [['Cortá los rectángulos y redondeá las esquinas con lija.', 'Sujetá cada uno sobre una madera y hacé un agujero de 4 mm cerca de un borde.', 'Pintá el diseño y pasá el cordón o la argolla.'], ['Cut the rectangles and round the corners with sandpaper.', 'Clamp each one onto a scrap of wood and make a 4 mm hole near one edge.', 'Paint the design and add the cord or the ring.']],
    own: {
      acrylic: [['Pedí en un taller con láser que corten los rectángulos con las esquinas redondeadas y un agujero de 4 mm. Si agujereás en casa cerca del borde se raja.', 'Sacá el papel protector y pintá el diseño con marcadores de pintura acrílica.', 'Pasá el cordón o la argolla.'], ['Ask a workshop with a laser to cut the rectangles with round corners and a 4 mm hole. If you drill near the edge at home it can crack.', 'Peel off the protective film and draw the design with acrylic paint markers.', 'Add the cord or the ring.']],
      pvc: [['Cortá los rectángulos con trincheta y regla de metal. Redondeá las esquinas.', 'Hacé un agujero de 4 mm cerca de un borde.', 'Lijá suave, pintá el diseño con acrílico y pasá el cordón o la argolla.'], ['Cut the rectangles with a craft knife and a metal ruler. Round the corners.', 'Make a 4 mm hole near one edge.', 'Sand lightly, paint the design with acrylic paint and add the cord or the ring.']],
      // A drill bit catches a glove and spins a loose piece, so the gloves come off and the piece is clamped.
      aluminium: [['Pedí en el taller que corten los rectángulos con guillotina.', 'Ponete guantes y redondeá las esquinas con una lima.', 'Sacate los guantes para agujerear. Sujetá la pieza con una prensa sobre una madera. Hacé un agujero de 4 mm con una mecha para metal. Usá anteojos de seguridad.', 'Ponete los guantes de nuevo y limá el borde del agujero.', 'Lijá suave, limpiá la pieza con alcohol y pasá primer para aluminio. Pintá el diseño y al final poné el cordón o la argolla.'], ['Ask the workshop to cut the rectangles with a guillotine.', 'Wear gloves and round the corners with a file.', 'Take the gloves off to drill. Clamp the piece onto a scrap of wood. Drill a 4 mm hole with a metal drill bit. Wear safety glasses.', 'Put the gloves back on and file the edge of the hole.', 'Sand it lightly, clean it with alcohol and apply aluminium primer. Paint the design and add the cord or the ring last.']],
    },
    versions: () => [10, 6, 3].map((count) => [one(60, 40, count)]),
  },
  {
    slug: 'garden-labels', only: [...PVC, ...METAL], purposes: ['home', 'gift', 'sell'], words: 'gardenlabel etiqueta cartelito planta almacigo plants seedling label', holds: 'huerta vivero garden',
    title: ['Etiquetas para la huerta', 'Garden labels'], how: ['El nombre de cada planta a la vista. El agua no las arruina.', 'The name of each plant in plain view. Water does not ruin them.'],
    steps: [['Cortá las tiras con trincheta y regla de metal. Dejá una punta abajo en cada una.', 'Lijá suave y pintá el nombre de cada planta con acrílico. El marcador común se borra con el sol.', 'Clavá cada una hasta la mitad al lado de su planta.'], ['Cut the strips with a craft knife and a metal ruler. Cut the bottom of each one into a point.', 'Sand lightly and paint the name of each plant with acrylic paint. Ordinary marker fades in the sun.', 'Push each one halfway into the soil next to its plant.']],
    own: {
      // Nobody pushes hard on a metal edge: it has no point and the soil is opened first.
      aluminium: [['Pedí en el taller que corten las tiras con guillotina.', 'Ponete guantes y limá los bordes. Redondeá bien las esquinas.', 'Lijá suave, limpiá cada tira con alcohol y pasá primer para aluminio.', 'Pintá el nombre de cada planta con esmalte para exterior.', 'Abrí la tierra con una palita y meté cada tira hasta la mitad.'], ['Ask the workshop to cut the strips with a guillotine.', 'Wear gloves and file the edges. Round the corners well.', 'Sand them lightly, clean them with alcohol and apply aluminium primer.', 'Paint the name of each plant with outdoor enamel.', 'Open the soil with a trowel and push each strip halfway in.']],
    },
    versions: () => [6, 4, 2].map((count) => [one(40, 200, count)]),
  },
  {
    slug: 'tangram', only: [...BOARDS, 'plywood'], purposes: ['play', 'gift', 'study'], words: 'tangram rompecabeza encastre didactic puzzle',
    title: ['Tangram', 'Tangram'], how: ['Un cuadrado que se parte en 7 piezas para armar figuras.', 'One square cut into 7 pieces that you arrange into shapes.'],
    steps: [['Cortá el cuadrado y dibujale una cuadrícula de 4 × 4. Copiá ahí las 7 piezas de la imagen.', 'Cortalas con cortes rectos y lijá bien los bordes.', 'Pintá cada una de un color. No es para menores de 3 años porque tiene partes chicas.'], ['Cut the square and draw a 4 × 4 grid on it. Copy the 7 pieces from the picture onto it.', 'Cut them out with straight cuts and sand the edges well.', 'Paint each one a different color. It is not for children under 3 because it has small parts.']],
    own: {
      acrylic: [['Cortá el cuadrado y dibujá una cuadrícula de 4 × 4 sobre el papel protector. Copiá ahí las 7 piezas de la imagen.', 'Cortalas con cortes rectos. Suavizá los bordes y las puntas con lija al agua mojada.', 'Sacá el papel y pintá cada una de un color. No es para menores de 3 años porque tiene partes chicas.'], ['Cut the square and draw a 4 × 4 grid on the protective film. Copy the 7 pieces from the picture onto it.', 'Cut them out with straight cuts. Smooth the edges and the tips with wet sandpaper.', 'Peel off the film and paint each one a different color. It is not for children under 3 because it has small parts.']],
    },
    versions: () => [[one(160, 160)], [one(120, 120)], [one(90, 90)]],
  },
  {
    slug: 'panels', only: [...BOARDS, 'osb', ...PVC, ...METAL, 'fibercement'], purposes: ['home', 'gift'], words: 'cuadro panel pared deco pintura arte wall decor art paint picture',
    title: ['Dos paneles decorativos', 'Two decorative panels'], how: ['Colgalos juntos con el mismo dibujo partido en dos.', 'Hang them together with one drawing split in two.'],
    steps: [['Cortá los dos paneles.', 'Ponelos juntos y pintá un solo dibujo sobre los dos.', 'Pegales atrás una cinta de montaje que aguante su peso y colgalos con un dedo de separación.'], ['Cut the two panels.', 'Put them together and paint one drawing across both.', 'Stick mounting tape on the back that can hold their weight and hang them a finger’s width apart.']],
    own: {
      acrylic: [['Cortá los dos paneles y sacales el papel protector.', 'Lijá suave donde vas a pintar. Ponelos juntos y pintá un solo dibujo con pintura acrílica sobre los dos.', 'Pegales cinta de montaje atrás y colgalos con un dedo de separación.'], ['Cut the two panels and peel off the protective film.', 'Sand lightly where you are going to paint. Put them together and paint one drawing across both with acrylic paint.', 'Stick mounting tape on the back and hang them a finger’s width apart.']],
      pvc: [['Cortá los dos paneles con trincheta y regla de metal.', 'Lijalos suave, ponelos juntos y pintá un solo dibujo con acrílico sobre los dos.', 'Pegales cinta de montaje atrás y colgalos con un dedo de separación.'], ['Cut the two panels with a craft knife and a metal ruler.', 'Sand them lightly, put them together and paint one drawing across both with acrylic paint.', 'Stick mounting tape on the back and hang them a finger’s width apart.']],
      aluminium: [['Pedí en el taller que corten los dos paneles con guillotina.', 'Ponete guantes y limá los bordes.', 'Lijalos suave, limpialos con alcohol y pasá primer para aluminio.', 'Ponelos juntos y pintá un solo dibujo sobre los dos.', 'Pegales cinta de montaje atrás y colgalos con un dedo de separación.'], ['Ask the workshop to cut the two panels with a guillotine.', 'Wear gloves and file the edges.', 'Sand them lightly, clean them with alcohol and apply aluminium primer.', 'Put them together and paint one drawing across both.', 'Stick mounting tape on the back and hang them a finger’s width apart.']],
      // The shop drills it too: the dust of a hole is as harmful as that of a cut.
      fibercement: [['Pedí en el taller que corten los dos paneles y hagan dos agujeros arriba a 3 cm del borde.', 'Pasales un trapo húmedo y esperá a que sequen. Ponelos juntos y pintá un solo dibujo con acrílico sobre los dos.', 'Atornillalos a la pared con tarugos y dejá un dedo de separación.'], ['Ask the workshop to cut the two panels and drill two holes at the top, 3 cm from the edge.', 'Wipe them with a damp cloth and let them dry. Put them together and paint one drawing across both with acrylic paint.', 'Screw them to the wall with wall plugs a finger’s width apart.']],
    },
    versions: () => [[one(300, 200, 2)], [one(180, 130, 2)], [one(120, 90, 2)]],
  },
  {
    slug: 'riser', only: ['plywood', 'melamine', 'osb'], purposes: ['study', 'home'], words: 'compu monitor elevador alzador riser soporte stand escritorio desk oficina office', holds: 'notebook laptop',
    title: ['Elevador para la notebook', 'Laptop riser'], how: ['Un banquito bajo que levanta la pantalla. No es para sentarse ni para pararse encima.', 'A low bench that raises the screen. Do not sit or stand on it.'],
    steps: [['Cortá la tapa y las dos patas. Lijá los cantos o tapalos con tapacanto.', 'Poné las patas debajo de la tapa y hacé un agujero fino para cada tornillo.', 'Pegá las patas y atornillalas desde arriba.'], ['Cut the top and the two legs. Sand the edges or cover them with edge banding.', 'Put the legs under the top and drill a thin hole for each screw.', 'Glue the legs and screw them on from above.']],
    versions: () => [[one(460, 240), one(240, 110, 2)], [one(380, 220), one(220, 100, 2)], [one(300, 200), one(200, 90, 2)]],
  },
  {
    slug: 'bookends', only: ['eucalyptus', 'plywood', 'marble', 'granite'], purposes: ['study', 'home', 'gift'], words: 'libro sujetalibro biblioteca book bookend library escritorio desk',
    title: ['Sujetalibros', 'Bookends'], how: ['Dos escuadras para que los libros no se caigan.', 'Two L-shaped supports that keep the books from falling over.'],
    steps: [['Cortá las cuatro partes.', 'Hacé un agujero fino para cada tornillo. Uní cada par en L con cola y dos tornillos.', 'Pegá fieltro debajo para que no se corran.'], ['Cut the four parts.', 'Drill a thin hole for each screw. Join each pair in an L shape with glue and two screws.', 'Stick felt underneath so that they do not slide.']],
    own: { marble: STONE_BOOKENDS, granite: STONE_BOOKENDS },
    versions: () => [[one(150, 120, 2), one(100, 120, 2)], [one(120, 90, 2), one(80, 90, 2)]],
  },
  {
    slug: 'key-rack', only: ['eucalyptus', 'plywood', 'melamine', 'osb'], purposes: ['home', 'gift', 'sell'], words: 'portallave llaves key',
    title: ['Portallaves', 'Key rack'], how: ['Tus llaves siempre en el mismo lugar. Es solo para llaves y cosas livianas.', 'Your keys always in the same place. Use it only for keys and other light things.'],
    steps: [['Cortá la tabla y lijá los cantos o tapalos con tapacanto.', 'Hacé un agujero fino para cada gancho y enroscalo. Usá ganchos de rosca corta para que no salgan por atrás.', 'Hacé un agujero cerca de cada punta y atornillala a la pared con dos tarugos.'], ['Cut the board and sand the edges or cover them with edge banding.', 'Drill a thin hole for each hook and screw it in. Use hooks with a short thread so that they do not come out the back.', 'Drill a hole near each end and screw the board to the wall with two wall plugs.']],
    versions: () => [[one(400, 100)], [one(280, 100)], [one(200, 80)]],
  },
  {
    slug: 'relief', only: BOARDS, purposes: ['home', 'gift', 'study'], words: 'relieve cuadro capa arte deco relief layer art decor picture',
    title: ['Cuadro en relieve', 'Layered paper art'], how: ['Capas de papel que aprovechan recortes.', 'Layers of paper that make good use of scraps.'],
    steps: [['Recortá las capas en papeles que tengas.', 'Pegalas de atrás hacia adelante con cartón entre medio.', 'Colgalo o apoyalo.'], ['Cut the layers from paper you already have.', 'Glue them from back to front with cardboard in between.', 'Hang it or lean it against a wall.']],
    own: {
      acrylic: [['Recortá las capas en papeles que tengas.', 'Sacá el papel protector. Pegá las capas de atrás hacia adelante con cinta doble faz y cartón entre medio.', 'Colgalo con cinta de montaje o apoyalo.'], ['Cut the layers from paper you already have.', 'Peel off the protective film. Stick the layers on from back to front with double-sided tape and cardboard in between.', 'Hang it with mounting tape or lean it against a wall.']],
    },
    versions: () => [],
  },
  {
    slug: 'painted-sign', only: [...BOARDS, 'plywood', 'osb', ...METAL, 'fibercement'], purposes: ['sell', 'home'], words: 'cartel letrero nombre marca logo bar cafe patente identific sign name brand licen',
    title: ['Cartel pintado', 'Painted sign'], how: ['El nombre de tu negocio o lo que quieras decir.', 'The name of your business or whatever you want to say.'],
    steps: [['Lijá suave y pintá el fondo.', 'Marcá las letras con lápiz y una regla.', 'Pintalas y protegelo con laca al agua. Ponelo bajo techo porque la lluvia lo arruina.'], ['Sand it lightly and paint the background.', 'Draw the letters with a pencil and a ruler.', 'Paint them and protect the sign with water-based varnish. Keep it under a roof because rain ruins it.']],
    own: {
      acrylic: [['Sacá el papel protector y lijá suave donde vas a pintar.', 'Pintá el fondo con pintura acrílica y dejalo secar. Marcá las letras con lápiz y regla.', 'Pintá las letras y dejá el cartel bajo techo porque la lluvia gasta la pintura.'], ['Peel off the protective film and sand lightly where you are going to paint.', 'Paint the background with acrylic paint and let it dry. Draw the letters with a pencil and a ruler.', 'Paint the letters and keep the sign under a roof because rain wears off the paint.']],
      aluminium: [['Ponete guantes y limá los bordes porque cortan.', 'Lijá suave, limpiá la chapa con alcohol y pasá primer para aluminio donde vas a pintar.', 'Pintá el color de base y dejalo secar. Marcá las letras con lápiz y regla y pintalas con esmalte.'], ['Wear gloves and file the edges because they are sharp.', 'Sand it lightly, clean it with alcohol and apply aluminium primer where you are going to paint.', 'Paint the base color and let it dry. Draw the letters with a pencil and a ruler and paint them with enamel.']],
      // It soaks up water, so the paint covers its back and its edges too.
      fibercement: [['Pasale un trapo húmedo y esperá a que seque. No la lijes en seco porque el polvo es dañino.', 'Pintá las dos caras y los bordes con látex acrílico para exterior.', 'Marcá las letras con lápiz y regla y pintalas con otro color de la misma pintura.'], ['Wipe it with a damp cloth and let it dry. Do not sand it dry because the dust is harmful.', 'Paint both sides and the edges with outdoor acrylic paint.', 'Draw the letters with a pencil and a ruler and paint them in another color of the same paint.']],
    },
    versions: () => [],
  },
  {
    slug: 'photos', only: [...BOARDS, 'melamine'], purposes: ['home', 'gift', 'study'], words: 'foto mural recuerdo inspiracion moodboard panel photo memory',
    title: ['Panel de fotos', 'Photo board'], how: ['Fotos o referencias de un proyecto siempre a la vista.', 'Photos or reference pictures for a project always in view.'],
    steps: [['Limpiá la pieza y lijá los bordes.', 'Probá el orden sin pegar.', 'Sujetá las fotos con cinta removible.'], ['Clean the piece and sand the edges.', 'Arrange the photos before you attach them.', 'Attach the photos with removable tape.']],
    own: {
      acrylic: [['Limpiá la pieza con un paño húmedo y suavizá los bordes con lija al agua mojada.', 'Probá el orden sin pegar.', 'Sujetá las fotos con cinta removible.'], ['Clean the piece with a damp cloth and smooth the edges with wet sandpaper.', 'Arrange the photos before you attach them.', 'Attach the photos with removable tape.']],
    },
    versions: () => [],
  },
  {
    slug: 'stone-coasters', only: ['ceramic', 'marble', 'granite'], purposes: ['gift', 'home', 'sell'], words: 'posavaso apoyavaso taza cafe coaster mug cup', holds: 'mesa mesita table',
    title: ['Posavasos', 'Coasters'], how: ['Fríos al tacto y fáciles de limpiar.', 'Cool to the touch and easy to clean.'],
    steps: [['Pedí en el taller que corten los cuadrados.', 'Suavizá los bordes con lija al agua mojada.', 'Pintá tu diseño con marcadores de pintura y pegá fieltro debajo.'], ['Ask the workshop to cut the squares.', 'Smooth the edges with wet sandpaper.', 'Draw your design with paint markers and glue felt underneath.']],
    versions: () => [6, 4, 2].map((count) => [one(90, 90, count)]),
  },
  {
    slug: 'house-number', only: [...STONE, ...METAL], purposes: ['home', 'gift', 'sell'], words: 'numero number plaque',
    title: ['Número para la puerta', 'House number'], how: ['El número de tu casa o el nombre de tu negocio.', 'The number of your house or the name of your business.'],
    steps: [['Pedí en el taller que corten la placa.', 'Marcá el número con una plantilla y pintalo con esmalte para exterior.', 'Fijala con el adhesivo que te indique el comercio para esa pared.'], ['Ask the workshop to cut the plaque.', 'Mark the number with a stencil and paint it with outdoor enamel.', 'Fix it with the adhesive the shop recommends for that wall.']],
    own: {
      aluminium: [['Pedí en el taller que corten la chapa con guillotina.', 'Ponete guantes y limá los bordes y las esquinas. Lijá suave y limpiá la chapa con alcohol.', 'Marcá el número con una plantilla. Pintalo con primer para aluminio y esmalte para exterior. Fijala con el adhesivo que te indique el comercio para esa pared.'], ['Ask the workshop to cut the plaque with a guillotine.', 'Wear gloves and file the edges and the corners. Sand it lightly and clean it with alcohol.', 'Mark the number with a stencil. Paint it with aluminium primer and outdoor enamel. Fix it with the adhesive the shop recommends for that wall.']],
    },
    versions: () => [[one(300, 170)], [one(200, 110)], [one(150, 85)]],
  },
  {
    slug: 'door-plate', only: METAL, purposes: ['home', 'sell'], words: 'kickplate', holds: 'puerta door',
    title: ['Protector para la puerta', 'Door protector'], how: ['Cuida la puerta donde la golpean los zapatos o la empujan las manos.', 'It protects the door where shoes hit it or hands push it.'],
    steps: [['Pedí en el taller que corten la chapa con guillotina.', 'Ponete guantes y limá los bordes y las esquinas.', 'Limpiá la puerta y el dorso de la chapa con alcohol.', 'Pegala con cinta de montaje. La ancha va abajo de todo y la chica al lado del picaporte.'], ['Ask the workshop to cut the plate with a guillotine.', 'Wear gloves and file the edges and the corners.', 'Clean the door and the back of the plate with alcohol.', 'Stick it on with mounting tape. The wide one goes at the bottom and the small one next to the handle.']],
    versions: () => [[one(700, 150)], [one(600, 150)], [one(300, 75)]],
  },
  {
    slug: 'plant-base', only: STONE, purposes: ['home', 'gift'], words: 'planta plants maceta pot',
    title: ['Base para plantas', 'Base for a plant pot'], how: ['El agua no mancha el piso ni el mueble.', 'Water does not stain the floor or the furniture.'],
    steps: [['Pedí en el taller que corten las bases que necesites.', 'Pegá cuatro topes de goma debajo de cada una.', 'Apoyá en el centro una maceta más chica que la base.'], ['Ask the workshop to cut as many bases as you need.', 'Glue four rubber feet under each one.', 'Put a pot smaller than the base in the middle.']],
    versions: () => [[one(200, 200, 2)], [one(200, 200)], [one(150, 150)]],
  },
  {
    slug: 'show-base', only: STONE, purposes: ['sell', 'home'], words: 'exhib display joya jewel', holds: 'jabon soap',
    title: ['Base para mostrar', 'Display base'], how: ['Lo que vendés se luce más sobre una base lisa.', 'What you sell stands out on a smooth base.'],
    steps: [['Limpiá la pieza con agua y jabón neutro.', 'Pegá fieltro debajo para que no raye.', 'Poné encima tres o cuatro productos.'], ['Clean the piece with water and mild soap.', 'Glue felt underneath so it does not scratch.', 'Put three or four products on top.']],
    versions: () => [],
  },
  {
    slug: 'tic-tac-toe', only: STONE, purposes: ['play', 'gift', 'home'], words: 'tateti tictactoe',
    title: ['Ta-te-ti', 'Tic-tac-toe'], how: ['Un tablero para dos con diez botones como fichas.', 'A board for two players with ten buttons as pieces.'],
    steps: [['Pedí en el taller que corten el cuadrado. Suavizá los bordes con lija al agua mojada.', 'Limpialo con alcohol. Marcá cuatro líneas con un marcador de pintura y una regla.', 'Pegá fieltro debajo. Usá botones o piedritas de dos colores. No es para menores de 3 años porque tiene partes chicas.'], ['Ask the workshop to cut the square. Smooth the edges with wet sandpaper.', 'Clean it with alcohol. Draw four lines with a paint marker and a ruler.', 'Glue felt underneath. Use buttons or pebbles in two colors. It is not for children under 3 because it has small parts.']],
    own: {
      fibercement: [['Pedí en el taller que corten el cuadrado. Pasale un trapo húmedo y no lo lijes en seco.', 'Pintalo con látex acrílico y esperá a que seque. Marcá cuatro líneas con un marcador de pintura y una regla.', 'Pegá fieltro debajo. Usá botones o piedritas de dos colores. No es para menores de 3 años porque tiene partes chicas.'], ['Ask the workshop to cut the square. Wipe it with a damp cloth and do not sand it dry.', 'Paint it with acrylic paint and let it dry. Draw four lines with a paint marker and a ruler.', 'Glue felt underneath. Use buttons or pebbles in two colors. It is not for children under 3 because it has small parts.']],
    },
    versions: () => [[one(200, 200)], [one(150, 150)]],
  },
  {
    slug: 'terrarium', only: GLASS, purposes: ['home', 'gift', 'sell'], words: 'terrari planta plant suculenta succulent musgo moss',
    title: ['Terrario abierto', 'Open terrarium'], how: ['Una caja de vidrio sin tapa para plantas chicas. No es para peces ni otros animales.', 'A glass box with no lid for small plants. It is not for fish or other animals.'],
    steps: [['Pedí en la vidriería que corten las cinco partes y pulan los bordes.', 'Limpiá los bordes con alcohol y abrí la ventana. Pegá los lados sobre la base con silicona para vidrio. Los cortos van entre los largos. Sujetalos con cinta tres días.', 'Poné piedritas y encima tierra y plantas chicas. Regá poco porque el agua no tiene salida.'], ['Ask the glass shop to cut the five parts and polish the edges.', 'Clean the edges with alcohol and open a window. Glue the sides onto the base with silicone for glass. The short ones go between the long ones. Hold them with tape for three days.', 'Add small stones and then soil and small plants. Water it very little because the water cannot drain.']],
    versions: (mm) => [[300, 150, 150], [200, 120, 120], [150, 100, 100]].map(([w, d, h]) => [one(w!, d!), one(w!, h!, 2), one(d! - 2 * mm, h!, 2)]),
  },
  {
    slug: 'memo-board', only: GLASS, purposes: ['study', 'home', 'gift'], words: 'pizarr anotar notas recordatorio whiteboard notes memo reminder',
    title: ['Pizarra de vidrio', 'Glass memo board'], how: ['Un vidrio con el dorso pintado. Escribís adelante con marcador y lo borrás con un paño.', 'A piece of glass with its back painted. Write on the front with a marker and wipe it with a cloth.'],
    steps: [['Pedí en la vidriería que corten el vidrio y pulan los bordes.', 'Pintá el dorso de un color liso y esperá a que seque.', 'Ponela en un atril firme y escribí con marcador para pizarra.'], ['Ask the glass shop to cut the glass and polish the edges.', 'Paint the back a plain color and let it dry.', 'Put it on a sturdy easel and write with a whiteboard marker.']],
    versions: () => [[one(400, 300)], [one(300, 200)], [one(200, 150)]],
  },
  {
    slug: 'glass-frame', only: GLASS, purposes: ['gift', 'home', 'sell'], words: 'portarretrato portaretrato marco foto retrato recuerdo frame photo picture portrait',
    title: ['Portarretrato de dos vidrios', 'Two-glass photo frame'], how: ['Una foto entre dos vidrios iguales que se sujetan con clips de metal.', 'A photo between two equal pieces of glass held by metal clips.'],
    steps: [['Pedí en la vidriería que corten los dos vidrios y pulan los bordes.', 'Limpialos y poné la foto en el medio.', 'Sujetá los bordes con los clips de metal.'], ['Ask the glass shop to cut the two pieces and polish the edges.', 'Clean them and put the photo in between.', 'Hold the edges together with the metal clips.']],
    versions: () => [[one(240, 180, 2)], [one(180, 130, 2)], [one(150, 100, 2)]],
  },
  {
    slug: 'glass-top', only: GLASS, purposes: ['home'], words: 'cubremesa', holds: 'mesa mesita table',
    title: ['Vidrio para la mesita', 'Glass for a side table'], how: ['Va apoyado sobre una mesita y la protege. No aguanta peso por sí solo.', 'It lies on a small table and protects it. It does not carry weight on its own.'],
    steps: [['Pedí en la vidriería que corten el vidrio y pulan los bordes.', 'Poné topes transparentes de goma sobre la mesa para que no se corra.', 'Apoyalo entero sobre la mesa sin que sobresalga.'], ['Ask the glass shop to cut the glass and polish the edges.', 'Put clear rubber feet on the table so that it does not slide.', 'Lay it flat on the table with nothing sticking out.']],
    versions: () => [[one(450, 450)], [one(350, 350)], [one(300, 200)]],
  },
  {
    slug: 'glass-coasters', only: GLASS, purposes: ['gift', 'home', 'sell'], words: 'posavaso apoyavaso coaster',
    title: ['Posavasos de vidrio', 'Glass coasters'], how: ['Para bebidas frías. Una taza muy caliente puede rajar un vidrio común.', 'For cold drinks. A very hot mug can crack ordinary glass.'],
    steps: [['Pedí en la vidriería que corten los cuadrados y pulan los bordes.', 'Limpiá el dorso con alcohol y pintá ahí tu diseño con pintura para vidrio. Dejá las esquinas sin pintar.', 'Cuando seque pegá un tope transparente de goma en cada esquina del dorso.'], ['Ask the glass shop to cut the squares and polish the edges.', 'Clean the back with alcohol and paint your design there with glass paint. Leave the corners unpainted.', 'Once it is dry, stick a clear rubber foot on each corner of the back.']],
    versions: () => [6, 4, 2].map((count) => [one(90, 90, count)]),
  },
  {
    slug: 'soap-base', only: ['ceramic', 'marble', 'granite', ...GLASS], purposes: ['home', 'gift'], words: 'jabon jaboner soap cremas lotion shampoo perfume', holds: 'bano bathroom lavatorio bacha sink',
    title: ['Base para jabón y cremas', 'Base for soap and lotion'], how: ['Los frascos quedan juntos al lado del lavatorio y el mueble no se moja.', 'Your bottles stay together next to the sink and the counter stays dry.'],
    steps: [['Pedí en el taller que corten la base. Suavizá los bordes con lija al agua mojada.', 'Pegá cuatro topes de goma debajo para que no resbale.', 'Ponela al lado del lavatorio con los frascos encima. Secá enseguida lo que se derrame.'], ['Ask the workshop to cut the base. Smooth the edges with wet sandpaper.', 'Glue four rubber feet underneath so that it does not slip.', 'Put it next to the sink with your bottles on top. Wipe up spills right away.']],
    own: {
      glass: [['Pedí en la vidriería que corten la base y pulan los bordes.', 'Pegá cuatro topes transparentes de goma debajo.', 'Ponela al lado del lavatorio con los frascos encima. Secala cuando se moje porque resbala.'], ['Ask the glass shop to cut the base and polish the edges.', 'Stick four clear rubber feet underneath.', 'Put it next to the sink with your bottles on top. Dry it when it gets wet because wet glass is slippery.']],
    },
    versions: () => [[one(250, 120)], [one(200, 100)], [one(150, 90)]],
  },
  {
    slug: 'pouch', only: SOFT, purposes: ['gift', 'study', 'sell'], words: 'estuche cartuchera neceser monedero pouch case', holds: 'lapic birome pencil pen maquillaje makeup',
    title: ['Estuche', 'Pouch'], how: ['Una sola pieza doblada que cierra con un broche. El grande y el mediano son para lápices y el chico para monedas o cables.', 'A single folded piece that closes with a snap. The big and the medium one hold pencils and the small one holds coins or cables.'],
    steps: [['Cortá el rectángulo y redondeá las dos esquinas de la solapa.', 'Doblá la parte de abajo hacia arriba para formar el bolsillo y dejá arriba una solapa más corta. Marcá dónde se tocan y poné ahí el broche a presión.', `Cosé los dos lados a 5 mm del borde. ${CLIPS[0]}`], ['Cut the rectangle and round the two corners of the flap.', 'Fold the bottom part up to make the pocket and leave a shorter flap at the top. Mark where they meet and put the snap there.', `Sew the two sides 5 mm from the edge. ${CLIPS[1]}`]],
    own: {
      denim: [['Cortá el rectángulo y pasale una costura recta a 1 cm de todo el borde. Así se deshilacha solo hasta ahí.', 'Doblá la parte de abajo hacia arriba para formar el bolsillo y dejá arriba una solapa más corta. Marcá dónde se tocan y poné ahí el broche a presión.', 'Cosé los dos lados sobre esa misma línea y sacá los hilos sueltos del borde.'], ['Cut the rectangle and sew a straight line 1 cm from the edge all the way round. It will only fray up to there.', 'Fold the bottom part up to make the pocket and leave a shorter flap at the top. Mark where they meet and put the snap there.', 'Sew the two sides along that same line and pull out the loose threads at the edge.']],
      leather: [['Cortá el rectángulo sobre una tabla con trincheta y regla de metal.', 'Doblá la parte de abajo hacia arriba para formar el bolsillo y dejá arriba una solapa más corta. Marcá dónde se tocan y poné ahí el broche a presión.', `Pegá apenas los dos lados con adhesivo de contacto. ${BY_HAND[0]}`], ['Cut the rectangle over a board with a craft knife and a metal ruler.', 'Fold the bottom part up to make the pocket and leave a shorter flap at the top. Mark where they meet and put the snap there.', `Glue just the edge of the two sides with contact adhesive. ${BY_HAND[1]}`]],
    },
    versions: () => [[one(220, 290)], [one(220, 230)], [one(140, 180)]],
  },
  {
    slug: 'tool-roll', only: SOFT, purposes: ['home', 'gift', 'sell'], words: 'toolroll portaherramienta portapincel', holds: 'herramienta tool pincel brush gubia chisel',
    title: ['Rollo para herramientas', 'Tool roll'], how: ['Cada herramienta va en su bolsillo y todo se enrolla. También sirve para pinceles.', 'Each tool goes in its own pocket and it all rolls up. It works for brushes too.'],
    steps: [['Cortá la pieza grande, la tira del bolsillo y la tira para atar.', `Apoyá el bolsillo sobre la parte de abajo de la pieza grande. Cosé los lados y el borde de abajo a 5 mm del borde. ${CLIPS[0]}`, 'Cosé líneas de arriba abajo en el bolsillo según el ancho de cada herramienta. Cosé una punta de la tira a un costado. Para cerrarlo rodeá el rollo con la tira y pasá la punta por debajo.'], ['Cut the big piece, the strip for the pocket and the strip to tie it.', `Lay the pocket on the bottom part of the big piece. Sew the sides and the bottom 5 mm from the edge. ${CLIPS[1]}`, 'Sew lines from top to bottom of the pocket to fit the width of each tool. Sew one end of the strip to one side. To close it, wrap the strip around the roll and tuck the end under.']],
    own: {
      denim: [['Cortá la pieza grande, la tira del bolsillo y la tira para atar. Pasales zigzag a los bordes para que no se deshilachen.', 'Doblá 1 cm el borde de arriba del bolsillo y cosé ese doblez. Apoyá el bolsillo sobre la parte de abajo de la pieza grande y cosé los lados y el borde de abajo.', 'Cosé líneas de arriba abajo en el bolsillo según el ancho de cada herramienta. Cosé una punta de la tira a un costado. Para cerrarlo rodeá el rollo con la tira y pasá la punta por debajo.'], ['Cut the big piece, the strip for the pocket and the strip to tie it. Zigzag the edges so they do not fray.', 'Fold the top edge of the pocket 1 cm and sew that fold. Lay the pocket on the bottom part of the big piece and sew the sides and the bottom.', 'Sew lines from top to bottom of the pocket to fit the width of each tool. Sew one end of the strip to one side. To close it, wrap the strip around the roll and tuck the end under.']],
      leather: [['Cortá la pieza grande, la tira del bolsillo y la tira para atar sobre una tabla con trincheta y regla de metal.', `Pegá apenas los lados y el borde de abajo del bolsillo sobre la pieza grande con adhesivo de contacto. ${BY_HAND[0]}`, 'Cosé igual unas líneas de arriba abajo según el ancho de cada herramienta. Fijá una punta de la tira a un costado con un remache. Para cerrarlo rodeá el rollo con la tira y pasá la punta por debajo.'], ['Cut the big piece, the strip for the pocket and the strip to tie it over a board with a craft knife and a metal ruler.', `Glue just the sides and the bottom edge of the pocket to the big piece with contact adhesive. ${BY_HAND[1]}`, 'Sew lines from top to bottom in the same way to fit the width of each tool. Fix one end of the strip to one side with a rivet. To close it, wrap the strip around the roll and tuck the end under.']],
    },
    versions: () => [[one(440, 320), one(440, 150), one(440, 30)], [one(320, 280), one(320, 130), one(380, 30)], [one(260, 220), one(260, 110), one(300, 30)]],
  },
  {
    slug: 'tote', only: SOFT, purposes: ['sell', 'gift', 'study'], words: 'bolso bolsa bolsita tote bag cartera',
    title: ['Bolso', 'Tote bag'], how: ['Dos paneles y dos manijas. Para llevar cosas livianas.', 'Two panels and two straps. For carrying light things.'],
    steps: [['Cortá los dos paneles y las dos manijas.', 'Doblá hacia adentro 3 cm del borde de arriba de cada panel y cosé. Doblá los bordes largos de cada manija hacia el centro y cosé los dos lados. Cosé cada manija a un panel con un cuadrado y una X.', `Poné los paneles con la cara buena hacia afuera y cosé los dos lados y el fondo a 1 cm del borde. ${CLIPS[0]}`], ['Cut the two panels and the two straps.', 'Fold in 3 cm of the top edge of each panel and sew it. Fold the long edges of each strap to the middle and sew both sides. Sew each strap to one panel with a square and an X.', `Put the panels together with the good sides out and sew the two sides and the bottom 1 cm from the edge. ${CLIPS[1]}`]],
    own: {
      denim: [['Cortá los dos paneles y las dos manijas. Pasales zigzag a los bordes para que no se deshilachen.', 'Doblá hacia adentro 3 cm del borde de arriba de cada panel y cosé. Doblá los bordes largos de cada manija hacia el centro y cosé los dos lados. Cosé cada manija a un panel con un cuadrado y una X.', 'Enfrentá los paneles con la cara buena hacia adentro. Cosé los dos lados y el fondo a 1 cm del borde y dalo vuelta.'], ['Cut the two panels and the two straps. Zigzag the edges so they do not fray.', 'Fold in 3 cm of the top edge of each panel and sew it. Fold the long edges of each strap to the middle and sew both sides. Sew each strap to one panel with a square and an X.', 'Put the panels together with the good sides facing each other. Sew the two sides and the bottom 1 cm from the edge and turn it right side out.']],
      leather: [['Cortá los dos paneles y las dos manijas sobre una tabla con trincheta y regla de metal.', 'Fijá cada manija a un panel con un cuadrado y una X de costura o con dos remaches en cada punta.', `Pegá apenas los dos lados y el fondo con adhesivo de contacto y la cara buena hacia afuera. ${BY_HAND[0]}`], ['Cut the two panels and the two straps over a board with a craft knife and a metal ruler.', 'Fix each strap to one panel with a sewn square and an X or with two rivets at each end.', `Glue just the edge of the two sides and the bottom with contact adhesive and the good sides out. ${BY_HAND[1]}`]],
    },
    // Thin materials make a strap of two layers. Leather is thick enough with one.
    versions: (mm) => [[380, 420, 600], [300, 340, 500], [220, 260, 400]].map(([w, h, strap]) => [one(w!, h!, 2), one(strap!, mm > 1 ? 30 : 60, 2)]),
  },
  {
    slug: 'laptop-sleeve', only: SOFT, purposes: ['study', 'gift', 'sell'], words: 'funda sleeve case', holds: 'notebook laptop compu tablet',
    title: ['Funda para notebook', 'Laptop sleeve'], how: ['Para una notebook de 15 o de 14 pulgadas o para una tablet. Cuida de los rayones pero no de los golpes.', 'For a 15 or 14 inch laptop or for a tablet. It protects from scratches but not from knocks.'],
    steps: [['Medí tu notebook. Cada rectángulo tiene que ser 5 cm más largo y 5 cm más ancho. Cortá los dos.', 'Ponelos con la cara buena hacia afuera y dejá abierto uno de los lados cortos.', `Cosé los otros tres lados a 1 cm del borde. ${CLIPS[0]}`], ['Measure your laptop. Each rectangle has to be 5 cm longer and 5 cm wider. Cut the two.', 'Put them together with the good sides out and leave one of the short sides open.', `Sew the other three sides 1 cm from the edge. ${CLIPS[1]}`]],
    own: {
      denim: [['Medí tu notebook. Cada rectángulo tiene que ser 5 cm más largo y 5 cm más ancho. Cortá los dos y pasales zigzag a los bordes.', 'Doblá 1 cm uno de los lados cortos de cada rectángulo y cosé ese doblez. Por ahí entra la notebook.', 'Enfrentalos con la cara buena hacia adentro. Cosé los otros tres lados a 1 cm del borde y dala vuelta.'], ['Measure your laptop. Each rectangle has to be 5 cm longer and 5 cm wider. Cut the two and zigzag the edges.', 'Fold one of the short sides of each rectangle 1 cm and sew that fold. The laptop goes in there.', 'Put them together with the good sides facing each other. Sew the other three sides 1 cm from the edge and turn it right side out.']],
      leather: [['Medí tu notebook. Cada rectángulo tiene que ser 5 cm más largo y 5 cm más ancho. Cortá los dos sobre una tabla con trincheta y regla de metal.', 'Ponelos con la cara buena hacia afuera y dejá abierto uno de los lados cortos.', `Pegá apenas los otros tres lados con adhesivo de contacto. ${BY_HAND[0]}`], ['Measure your laptop. Each rectangle has to be 5 cm longer and 5 cm wider. Cut the two over a board with a craft knife and a metal ruler.', 'Put them together with the good sides out and leave one of the short sides open.', `Glue just the edge of the other three sides with contact adhesive. ${BY_HAND[1]}`]],
    },
    versions: () => [[one(410, 295, 2)], [one(375, 275, 2)], [one(310, 235, 2)]],
  },
  {
    slug: 'notebook-cover', only: SOFT, purposes: ['study', 'gift', 'sell'], words: 'notebookcover forro', holds: 'cuaderno libreta agenda apunte notebook notepad journal planner',
    title: ['Tapa para cuaderno', 'Notebook cover'], how: ['Para un cuaderno A4, A5 o A6. Se saca y se usa en el próximo.', 'For an A4, A5 or A6 notebook. You can take it off and use it on the next one.'],
    steps: [['Cortá el rectángulo y apoyale encima el cuaderno abierto.', 'Doblá hacia adentro lo que sobra a los costados. Esas dos solapas sostienen las tapas.', `Sacá el cuaderno y cosé las solapas arriba y abajo a 5 mm del borde. ${CLIPS[0]}`], ['Cut the rectangle and lay the open notebook on it.', 'Fold in what is left over at the sides. Those two flaps hold the covers.', `Take the notebook out and sew the flaps at the top and the bottom 5 mm from the edge. ${CLIPS[1]}`]],
    own: {
      denim: [['Cortá el rectángulo y pasale zigzag a todo el borde para que no se deshilache. Apoyale encima el cuaderno abierto.', 'Doblá hacia adentro lo que sobra a los costados. Esas dos solapas sostienen las tapas.', 'Sacá el cuaderno y cosé las solapas arriba y abajo a 5 mm del borde.'], ['Cut the rectangle and zigzag all the edges so they do not fray. Lay the open notebook on it.', 'Fold in what is left over at the sides. Those two flaps hold the covers.', 'Take the notebook out and sew the flaps at the top and the bottom 5 mm from the edge.']],
      leather: [['Cortá el rectángulo sobre una tabla con trincheta y regla de metal. Apoyale encima el cuaderno abierto.', 'Doblá hacia adentro lo que sobra a los costados. Esas dos solapas sostienen las tapas.', `Sacá el cuaderno y pegá apenas las solapas arriba y abajo con adhesivo de contacto. ${BY_HAND[0]}`], ['Cut the rectangle over a board with a craft knife and a metal ruler. Lay the open notebook on it.', 'Fold in what is left over at the sides. Those two flaps hold the covers.', `Take the notebook out and glue just the edge of the flaps at the top and the bottom with contact adhesive. ${BY_HAND[1]}`]],
    },
    // The open notebook with its spine, two flaps and 3 cm more of height.
    versions: () => [[one(590, 330)], [one(440, 240)], [one(330, 180)]],
  },
  {
    slug: 'cable-wraps', only: SOFT, purposes: ['gift', 'home', 'sell'], words: 'sujetacable cable cargador auricular charger headphone earphone earbud',
    title: ['Sujetacables', 'Cable wraps'], how: ['Una tira con broche para cada cable enrollado.', 'A strip with a snap for each coiled cable.'],
    steps: [['Cortá las tiras con tijera o con trincheta y regla de metal. Redondeá las puntas.', 'Cerrá cada tira alrededor del cable y marcá dónde se tocan las puntas.', 'Hacé un agujero en cada marca con un sacabocados y poné las dos partes del broche a presión. Probalo en un recorte primero.'], ['Cut the strips with scissors or with a craft knife and a metal ruler. Round the ends.', 'Close each strip around the cable and mark where the ends meet.', 'Make a hole at each mark with a hole punch and put on the two parts of the snap. Try it on a scrap first.']],
    own: {
      denim: [['Cortá las tiras con tijera y pasales una costura recta a 5 mm del borde. Así se deshilachan solo hasta ahí.', 'Cerrá cada tira alrededor del cable y marcá dónde se tocan las puntas.', 'Hacé un agujero en cada marca con un sacabocados y poné las dos partes del broche a presión. Probalo en un recorte primero.'], ['Cut the strips with scissors and sew a straight line 5 mm from the edge. They will only fray up to there.', 'Close each strip around the cable and mark where the ends meet.', 'Make a hole at each mark with a hole punch and put on the two parts of the snap. Try it on a scrap first.']],
    },
    versions: () => [10, 6, 4].map((count) => [one(160, 40, count)]),
  },
  {
    slug: 'desk-mat', only: ['fauxleather', 'tarp', 'leather'], purposes: ['study', 'home', 'gift'], words: 'escritorio desk oficina office mousepad mat', holds: 'mesa mesita table',
    title: ['Protector de escritorio', 'Desk mat'], how: ['Cuida la mesa de los rayones. Los grandes van debajo del teclado y del mouse y el chico debajo del mouse o de un cuaderno.', 'It protects the table from scratches. The big ones go under the keyboard and the mouse and the small one under the mouse or a notebook.'],
    steps: [['Cortá el rectángulo con trincheta y regla de metal y redondeá las esquinas.', 'Si querés cosé una vuelta a 5 mm del borde como adorno con puntada larga.', 'Apoyalo con la cara buena hacia arriba. No le pongas nada caliente encima.'], ['Cut the rectangle with a craft knife and a metal ruler and round the corners.', 'If you like, sew all the way round 5 mm from the edge as a decoration with long stitches.', 'Lay it with the good side up. Do not put anything hot on it.']],
    own: {
      leather: [['Cortá el rectángulo sobre una tabla con trincheta y regla de metal y redondeá las esquinas.', `Si querés cosé una vuelta como adorno. ${BY_HAND[0]}`, 'Apoyalo con la cara buena hacia arriba. No le pongas nada caliente ni mojado encima.'], ['Cut the rectangle over a board with a craft knife and a metal ruler and round the corners.', `If you like, sew all the way round as a decoration. ${BY_HAND[1]}`, 'Lay it with the good side up. Do not put anything hot or wet on it.']],
    },
    versions: () => [[one(800, 400)], [one(600, 350)], [one(400, 300)]],
  },
  {
    slug: 'cushion', only: ['denim', 'fauxleather'], purposes: ['home', 'gift', 'sell'], words: 'almohadon cushion cojin pillow funda case',
    title: ['Funda de almohadón', 'Cushion cover'], how: ['La espalda son dos partes que se cruzan y no lleva cierre. El relleno se compra aparte.', 'The back is two parts that overlap, so it needs no zipper. You buy the filling separately.'],
    steps: [['Cortá el cuadrado del frente y las dos partes de la espalda.', 'Apoyá las dos partes de la espalda sobre el frente con las caras buenas enfrentadas. En el medio se tienen que cruzar.', `Cosé los cuatro lados a 1 cm del borde. ${CLIPS[0]} Dala vuelta por la abertura y poné el relleno.`], ['Cut the square for the front and the two parts of the back.', 'Lay the two parts of the back on the front with the good sides facing each other. They have to overlap in the middle.', `Sew the four sides 1 cm from the edge. ${CLIPS[1]} Turn it right side out through the opening and put the filling in.`]],
    own: {
      denim: [['Cortá el cuadrado del frente y las dos partes de la espalda. Pasales zigzag a los bordes.', 'Doblá 2 cm uno de los lados largos de cada parte de la espalda y cosé ese doblez. Apoyalas sobre el frente con las caras buenas enfrentadas y los dobleces cruzados en el medio.', 'Cosé los cuatro lados a 1 cm del borde. Dala vuelta por la abertura y poné el relleno.'], ['Cut the square for the front and the two parts of the back. Zigzag the edges.', 'Fold one of the long sides of each back part 2 cm and sew that fold. Lay them on the front with the good sides facing each other and the folds overlapping in the middle.', 'Sew the four sides 1 cm from the edge. Turn it right side out through the opening and put the filling in.']],
    },
    // The two parts of the back add 14 cm to the front, which is what they overlap.
    versions: () => [520, 420, 320].map((side) => [one(side, side), one(side, side / 2 + 70, 2)]),
  },
  {
    slug: 'pennants', only: ['denim', 'tarp'], purposes: ['gift', 'home', 'sell'], words: 'banderin guirnalda bunting pennant garland',
    title: ['Banderines', 'Pennants'], how: ['Una guirnalda para una fiesta, un cuarto o tu puesto.', 'A garland for a party, a bedroom or your market stand.'],
    steps: [['Cortá los rectángulos. Dejá 3 cm enteros arriba y cortá desde ahí en diagonal hasta el medio del borde de abajo.', 'Doblá esos 3 cm hacia atrás sobre un cordón y cosé el doblez sin agarrar el cordón.', 'Separalos a tu gusto y hacé un nudo en cada punta del cordón.'], ['Cut the rectangles. Leave 3 cm whole at the top and cut from there at an angle to the middle of the bottom edge.', 'Fold those 3 cm back over a cord and sew the fold without catching the cord.', 'Space them as you like and tie a knot at each end of the cord.']],
    own: {
      denim: [['Cortá los rectángulos. Dejá 3 cm enteros arriba y cortá desde ahí en diagonal hasta el medio del borde de abajo.', 'Pasá una costura recta a 5 mm de los bordes en diagonal para que se deshilachen solo hasta ahí.', 'Doblá esos 3 cm hacia atrás sobre un cordón y cosé el doblez sin agarrar el cordón. Hacé un nudo en cada punta.'], ['Cut the rectangles. Leave 3 cm whole at the top and cut from there at an angle to the middle of the bottom edge.', 'Sew a straight line 5 mm from the slanted edges so that they only fray up to there.', 'Fold those 3 cm back over a cord and sew the fold without catching the cord. Tie a knot at each end.']],
    },
    versions: () => [10, 6, 4].map((count) => [one(120, 180, count)]),
  },
]
export const SLUGS = WRITTEN.map((idea) => idea.slug)

/** Nobody cuts these at home: the shop, the workshop or the glass shop does. */
export const cutByShop = (material: string) => [...STONE, ...GLASS, ...METAL].includes(material)
export { noHeat, noLaser } from './laser'

/** What each material is worked with. */
export const TOOLS: Record<string, Both> = {
  mdf: ['Láser, caladora o sierra. Lija fina y cola vinílica. Usá mascarilla. El polvo de MDF no se respira.', 'Laser cutter, jigsaw or saw. Fine sandpaper and white glue. Wear a dust mask. Do not breathe in MDF dust.'],
  eucalyptus: ['Sierra o caladora. Lija, cola para madera y taladro. Con 15 mm ayudan los tornillos.', 'Saw or jigsaw. Sandpaper, wood glue and a drill. Screws help with boards 15 mm thick.'],
  greyboard: ['Trincheta y regla de metal. Cortá en varias pasadas. Cola vinílica.', 'Craft knife and metal ruler. Cut in several light passes. White glue.'],
  acrylic: ['Láser o cortador de acrílico con regla de metal. Marcá la línea de 10 a 15 veces y quebrala contra el borde de una mesa. Dejale el papel protector mientras cortás. Adhesivo para acrílico.', 'Laser cutter or an acrylic scoring knife with a metal ruler. Score the line 10 to 15 times and snap it over the edge of a table. Keep the protective film on while you cut. Acrylic adhesive.'],
  ceramic: ['Los cortes los hace el taller con agua porque el polvo es dañino. Lija al agua y fieltro adhesivo.', 'The workshop cuts it with water because the dust is harmful. Wet sandpaper and adhesive felt.'],
  marble: ['Los cortes los hace el taller con agua porque el polvo es dañino. Pesa bastante. Lija al agua y fieltro adhesivo.', 'The workshop cuts it with water because the dust is harmful. It is heavy. Wet sandpaper and adhesive felt.'],
  plywood: ['Sierra o caladora. Lija, cola para madera, taladro y tornillos. Usá mascarilla para el polvo.', 'Saw or jigsaw. Sandpaper, wood glue, a drill and screws. Wear a mask against the dust.'],
  melamine: ['Sierra con diente fino para que no se salte. Los cantos se tapan con tapacanto. Usá taladro y tornillos porque la cola agarra poco en la cara lisa.', 'A fine-toothed saw so it does not chip. Cover the edges with edge banding. Use a drill and screws because glue holds poorly on the smooth face.'],
  osb: ['Sierra o caladora. Lija, cola para madera, taladro y tornillos finos. Usá mascarilla para el polvo.', 'Saw or jigsaw. Sandpaper, wood glue, a drill and thin screws. Wear a mask against the dust.'],
  fibercement: ['Los cortes los hace el taller porque el polvo es dañino. No lo lijes en seco. Se pinta con látex acrílico. En una pared también se fija con tornillos.', 'The workshop cuts it because the dust is harmful. Do not sand it dry. Paint it with acrylic paint. On a wall you can also use screws.'],
  granite: ['Los cortes los hace el taller con agua porque el polvo es dañino. Pesa bastante. Lija al agua y fieltro adhesivo.', 'The workshop cuts it with water because the dust is harmful. It is heavy. Wet sandpaper and adhesive felt.'],
  glass: ['Los cortes los hace la vidriería y también pule los bordes. No lo cortes en casa. Usá guantes si un borde está sin pulir. Se pega con silicona para vidrio y se pinta con pintura para vidrio.', 'The glass shop cuts it and polishes the edges. Do not cut it at home. Wear gloves if an edge is not polished. Glue it with silicone for glass and paint it with glass paint.'],
  aluminium: ['Los cortes los hace el taller con guillotina. Los bordes quedan filosos. Usá guantes y limalos. Para pintar lijá suave, limpiá con alcohol y pasá primer para aluminio.', 'The workshop cuts it with a guillotine. The edges come out sharp. Wear gloves and file them. To paint it, sand lightly, clean it with alcohol and apply aluminium primer.'],
  pvc: ['Nunca lo cortes con láser porque suelta gases tóxicos. Trincheta y regla de metal en varias pasadas. Adhesivo para PVC con la ventana abierta. La cola vinílica no lo pega.', 'Never cut it with a laser because it gives off toxic gases. Craft knife and metal ruler in several light passes. PVC adhesive with the window open. White glue does not hold it.'],
  denim: ['Tijera bien afilada. Máquina de coser con aguja para denim. También se cose a mano con aguja gruesa. Lavalo antes de cortar porque se achica y destiñe.', 'Sharp scissors. Sewing machine with a denim needle. You can also sew it by hand with a thick needle. Wash it before you cut it because it shrinks and its color runs.'],
  fauxleather: ['Nunca la cortes con láser porque suelta gases tóxicos. Tijera o trincheta con regla de metal. Clips y puntada larga para coserla. También sirven los remaches o un adhesivo para vinilo. Probalo antes en un recorte.', 'Never cut it with a laser because it gives off toxic gases. Scissors or a craft knife with a metal ruler. Clips and long stitches to sew it. Rivets or a vinyl adhesive also work. Try it on a scrap first.'],
  tarp: ['Nunca la cortes con láser porque suelta gases tóxicos. Tijera o trincheta con regla de metal. Clips, aguja gruesa y puntada larga para coserla. También sirven los remaches o un adhesivo para vinilo. Probalo antes en un recorte.', 'Never cut it with a laser because it gives off toxic gases. Scissors or a craft knife with a metal ruler. Clips, a thick needle and long stitches to sew it. Rivets or a vinyl adhesive also work. Try it on a scrap first.'],
  leather: ['Nunca lo cortes con láser porque puede soltar gases tóxicos. Trincheta y regla de metal en varias pasadas sobre una tabla. Punzón, hilo encerado y dos agujas para coserlo a mano. También sirven los remaches o el adhesivo de contacto.', 'Never cut it with a laser because it can give off toxic gases. Craft knife and metal ruler in several passes over a board. An awl, waxed thread and two needles to sew it by hand. Rivets or contact adhesive also work.'],
}
/** What each material is for and how it behaves, and what we show first of all that can be made with it. */
export const USES: Record<string, { good: Both; care: Both; first: string[] }> = {
  mdf: {
    good: ['Para organizadores, cajas y relojes.', 'For desk organizers, boxes and clocks.'], first: ['organizer', 'box', 'clock', 'model-base'],
    care: ['Se corta con láser y se pinta bien. El agua lo hincha.', 'You can cut it with a laser and it is easy to paint. Water makes it swell.'],
  },
  eucalyptus: {
    good: ['Para sujetalibros, posavasos y portallaves.', 'For bookends, coasters and key racks.'], first: ['bookends', 'coasters', 'key-rack', 'painted-sign', 'display'],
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
    good: ['Para posavasos, números de casa y tableros de ta-te-ti.', 'For coasters, house numbers and tic-tac-toe boards.'], first: ['stone-coasters', 'house-number', 'tic-tac-toe', 'soap-base', 'plant-base', 'show-base'],
    care: ['No le hace nada el agua. Se rompe si se cae.', 'Water does it no harm. It breaks if you drop it.'],
  },
  marble: {
    good: ['Para sujetalibros, posavasos y bases para jabón.', 'For bookends, coasters and bases for soap.'], first: ['bookends', 'stone-coasters', 'soap-base', 'tic-tac-toe', 'show-base'],
    care: ['Es pesado y muy firme. El limón y el vinagre lo manchan.', 'It is heavy and very strong. Lemon and vinegar stain it.'],
  },
  plywood: {
    good: ['Para elevadores de notebook, cajones para plantas y sujetalibros.', 'For laptop risers, plant boxes and bookends.'], first: ['riser', 'planter', 'bookends', 'key-rack', 'coasters'],
    care: ['Es firme y se puede atornillar. Con barniz dura más.', 'It is strong and you can use screws in it. Varnish makes it last longer.'],
  },
  melamine: {
    good: ['Para elevadores de notebook, cajones para guardar y portallaves.', 'For laptop risers, storage boxes and key racks.'], first: ['riser', 'crate', 'key-rack', 'display', 'model-base'],
    care: ['Ya viene terminada y se limpia con un paño. El agua hincha los cantos sin tapar.', 'It comes finished and you can wipe it clean. Water swells the bare edges.'],
  },
  osb: {
    good: ['Para cajones de plantas, elevadores de notebook y carteles.', 'For plant boxes, laptop risers and signs.'], first: ['planter', 'riser', 'painted-sign', 'key-rack', 'display'],
    care: ['Es firme y se puede atornillar. Sin protección, el agua lo hincha.', 'It is strong and you can use screws in it. Without protection, water makes it swell.'],
  },
  fibercement: {
    good: ['Para números de casa, bases para plantas y carteles pintados.', 'For house numbers, plant bases and painted signs.'], first: ['house-number', 'plant-base', 'painted-sign', 'panels', 'tic-tac-toe'],
    care: ['Aguanta bien la humedad. Los bordes se pueden quebrar con un golpe.', 'It stands up well to damp. A knock can break its edges.'],
  },
  granite: {
    good: ['Para números de casa, sujetalibros y tableros de ta-te-ti.', 'For house numbers, bookends and tic-tac-toe boards.'], first: ['house-number', 'bookends', 'tic-tac-toe', 'stone-coasters', 'soap-base'],
    care: ['Es pesado y muy duro. Se limpia con agua y jabón neutro.', 'It is heavy and very hard. Clean it with water and mild soap.'],
  },
  glass: {
    good: ['Para terrarios, pizarras y portarretratos.', 'For terrariums, memo boards and photo frames.'], first: ['terrarium', 'memo-board', 'glass-frame', 'glass-coasters', 'soap-base'],
    care: ['Deja pasar la luz y se limpia con un paño. Se rompe si se cae.', 'It lets light through and you can clean it with a cloth. It breaks if you drop it.'],
  },
  aluminium: {
    good: ['Para números de casa, carteles y llaveros.', 'For house numbers, signs and keychains.'], first: ['house-number', 'painted-sign', 'tags', 'garden-labels', 'door-plate'],
    care: ['Es liviano y no se oxida como el hierro. Los bordes recién cortados son filosos.', 'It is light and does not rust like iron. Freshly cut edges are sharp.'],
  },
  pvc: {
    good: ['Para carteles, maquetas y cajas.', 'For signs, scale models and boxes.'], first: ['signs', 'model-base', 'box', 'garden-labels', 'organizer'],
    care: ['Es liviano y el agua no lo daña. Nunca lo cortes con láser porque suelta gases tóxicos.', 'It is light and water does it no harm. Never cut it with a laser because it gives off toxic gases.'],
  },
  denim: {
    good: ['Para bolsos, estuches y fundas de almohadón.', 'For tote bags, pouches and cushion covers.'], first: ['tote', 'pouch', 'cushion', 'pennants', 'tool-roll'],
    care: ['Es firme y se cose bien. Se deshilacha en los bordes y se achica en el primer lavado.', 'It is strong and easy to sew. It frays at the edges and shrinks in the first wash.'],
  },
  fauxleather: {
    good: ['Para tapas de cuaderno, fundas de notebook y protectores de escritorio.', 'For notebook covers, laptop sleeves and desk mats.'], first: ['notebook-cover', 'laptop-sleeve', 'desk-mat', 'pouch', 'cushion'],
    care: ['Se limpia con un paño húmedo. Nunca la cortes con láser porque suelta gases tóxicos.', 'You can clean it with a damp cloth. Never cut it with a laser because it gives off toxic gases.'],
  },
  tarp: {
    good: ['Para bolsos, rollos para herramientas y banderines.', 'For tote bags, tool rolls and pennants.'], first: ['tote', 'tool-roll', 'pennants', 'pouch', 'desk-mat'],
    care: ['El agua no la pasa y se limpia con un paño. Nunca la cortes con láser porque suelta gases tóxicos.', 'Water does not go through it and you can wipe it clean. Never cut it with a laser because it gives off toxic gases.'],
  },
  leather: {
    good: ['Para sujetacables, tapas de cuaderno y estuches.', 'For cable wraps, notebook covers and pouches.'], first: ['cable-wraps', 'notebook-cover', 'pouch', 'tool-roll', 'desk-mat'],
    care: ['Es muy firme y se cose a mano. Nunca lo cortes con láser porque puede soltar gases tóxicos.', 'It is very strong and you can sew it by hand. Never cut it with a laser because it can give off toxic gases.'],
  },
}
const thickness = (material: string) => MATERIALS.find((m) => m.id === material)?.mm ?? 3
export const suits = (idea: Pick<Written, 'only'>, material: string) => idea.only.includes(material)
/** The materials that are worked in the same way, and so share their ideas. PVC is a board too, with a few ideas of its own. */
const alikeTo = (material: string) => [STONE, GLASS, METAL, SOFT].find((group) => group.includes(material)) ?? [...BOARDS, 'plywood', 'melamine', 'osb', ...PVC]
export const suitsAlike = (idea: Pick<Written, 'only'>, material: string) => alikeTo(material).some((one) => suits(idea, one))
/** Two parts of the same size are one line in the list. */
const joined = (pieces: Piece[]) => pieces.reduce<Piece[]>((list, piece) => {
  const same = list.find((other) => other.w === piece.w && other.h === piece.h)
  return same ? list.map((other) => (other === same ? { ...same, count: same.count + piece.count } : other)) : [...list, piece]
}, [])
/** One of ours, for this material. */
export const forMaterial = ({ slug, title, how, steps, own, cuts, versions }: Written, material: string): Idea => ({ slug, title, how, steps: own?.[material] ?? steps, cuts, versions: versions(thickness(material)).map(joined) })

/** What the AI answers, or what our server passes on. Anything with another shape is left out. */
export function readIdeas(answer: unknown, fromTheAI = false): Idea[] {
  const list = Array.isArray(answer) ? answer : (answer as { ideas?: unknown } | null)?.ideas
  if (!Array.isArray(list)) return []
  const short = (value: unknown, most: number): value is string => typeof value === 'string' && value.trim() !== '' && value.length <= most
  return list.flatMap((one): Idea[] => {
    if (one?.ai && !fromTheAI) return [one as Idea] // already read by our server
    const { titleEs, titleEn, howEs, howEn, pieces, like } = one ?? {}
    if (!short(titleEs, 60) || !short(titleEn, 60) || !short(howEs, 200) || !short(howEn, 200)) return []
    if (!Array.isArray(pieces) || pieces.length > 6) return []
    const parts = pieces.map((p) => ({ w: p?.w, h: p?.h, count: p?.count }))
    return [{ ai: true, title: [titleEs, titleEn], how: [howEs, howEn], versions: parts.length ? [parts] : [], ...(SLUGS.includes(like) && { slug: like }) }]
  })
}

/** How soon an idea is shown for a material: first the ones its text says it is good for. */
export const turnOf = (material: string) => ({ slug }: Pick<Written, 'slug'>) => {
  const { first } = USES[material]!
  return first.includes(slug) ? first.indexOf(slug) : first.length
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
  const turn = turnOf(material)
  const found: Proposal[] = []
  for (const idea of WRITTEN.filter((one) => suits(one, material)).sort((a, b) => turn(a) - turn(b))) {
    const fits = found.length < most && fitIn(forMaterial(idea, material), sheet, false)
    if (fits) found.push(fits)
  }
  return found
}

export const list = (names: string[], and: string) => names.join(', ').replace(/, ([^,]*)$/, ` ${and} $1`)
/** What it is for. In a small piece, only what they see: nothing is promised that does not fit. */
export function goodFor(material: string, shown: Proposal[]): Both {
  const { good, first } = USES[material]!
  if (first.slice(0, 3).every((slug, i) => shown[i]?.idea.slug === slug)) return good
  if (!shown.length) return ['No alcanza para nuestras ideas.', 'It is not big enough for our ideas.']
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

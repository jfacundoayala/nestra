type Both = [string, string]

/** How the person finds a material in Inspire: simple families, each with the ones we have. */
export const FAMILIES: { name: Both; of: string[] }[] = [
  { name: ['Maderas', 'Wood and boards'], of: ['mdf', 'eucalyptus', 'plywood', 'melamine', 'osb'] },
  { name: ['Plásticos', 'Plastics'], of: ['acrylic', 'pvc'] },
  { name: ['Vidrio', 'Glass'], of: ['glass'] },
  { name: ['Metal', 'Metal'], of: ['aluminium'] },
  { name: ['Cartón', 'Cardboard'], of: ['greyboard'] },
  { name: ['Piedra, cerámica y cemento', 'Stone, ceramic and cement'], of: ['marble', 'granite', 'ceramic', 'fibercement'] },
  { name: ['Telas y cueros', 'Fabric and leather'], of: ['denim', 'fauxleather', 'tarp', 'leather'] },
]

/*
 * What is said here on top of USES and TOOLS (ideas.ts), and where it was checked:
 * - wood dust: https://www.hse.gov.uk/woodworking/wooddust.htm
 * - no gloves near a drill or a saw: https://stacks.cdc.gov/view/cdc/216121
 * - the piece held with a clamp: https://www.osha.gov/sites/default/files/publications/osha3080.pdf
 * - how acrylic is snapped, drilled and cleaned: https://www.plasticsheetsdirect.co.uk/acrylic-sheets-a-complete-technical-guide/
 * - no gloves near moving parts, and safety glasses: https://www.ccohs.ca/oshanswers/safety_haz/metalworking/general.html
 * - the extractor of a laser cutter: https://ehs.yale.edu/resource/download/1142
 * - PVC is not heated or cut with a laser: https://ehs.mit.edu/laser-cutter-safety
 * - the dust of stone and tile: https://www.osha.gov/dts/hazardalerts/silica_hazard_alert.html
 * - the dust of fiber cement: https://www.osha.gov/Publications/OSHA3927.pdf
 * - the hand away from the blade: https://www.oshaeducationcenter.com/safety-tips-for-box-cutters-and-utility-knives
 * - big stone slabs: https://www.hse.gov.uk/stonemasonry/handling-storage-slabs.htm
 * - how glass is carried and stored: https://www.windowanddoor.com/article/best-practices-safely-handling-glass
 *   and https://glassmagazine.com/article/glass-handling-safety
 * - faux leather and vinyl do not go in a laser cutter: https://www.colorado.edu/ehs/laboratory-research-safety/laser-safety/laser-cutters
 * - the toxic chromium of leather under a laser, and that most of it is tanned with it "even if nothing says so": https://wiki.happylab.at/w/Nicht_geeignete_Materialien/en
 * - tightly woven cotton can be cut with a laser: https://ideate.cmu.edu/resources/equipment/laser-cutters/material-selection.html
 * - denim shrinks and its color runs in the first wash, and it frays: https://sewingsociety.com/tips-for-sewing-denim
 * - contact adhesive with fresh air and away from flames: https://doh.wa.gov/community-and-environment/contaminants/art-hazards/adhesives
 * - vinyl keeps water out and its seams do not: https://www.derflex.com/how-to-sew-tarp-fabric.html
 * - a hide is not a rectangle, and it is not even: https://coyotebayleather.com/blogs/craftslover/how-much-of-a-leather-hide-can-you-actually-use
 */
type Tip = Both
const DUST: Tip = ['Usá mascarilla. El polvo de madera no se respira.', 'Wear a dust mask. Do not breathe in wood dust.']
const EYES: Tip = ['Usá anteojos de seguridad para cortar, lijar y agujerear.', 'Wear safety glasses to cut, sand and drill.']
const GLOVES: Tip = ['No uses guantes con el taladro ni con la sierra porque se enganchan.', 'Do not wear gloves with a drill or a saw because they can get caught.']
const CLAMP: Tip = ['Sujetá la pieza con una prensa antes de cortarla o agujerearla.', 'Clamp the piece before you cut it or drill it.']
const FUMES: Tip = ['El láser hace humo. Tiene que tener el extractor prendido.', 'A laser cutter makes fumes. Its extractor has to be on.']
const BLADE: Tip = ['Dejá la otra mano lejos del filo.', 'Keep your other hand away from the blade.']
const STONE_DUST: Tip = ['No lo cortes ni lo lijes en seco. Ese polvo daña los pulmones.', 'Do not cut it or sand it dry. That dust harms the lungs.']
const HEAVY: Tip = ['No muevas una pieza grande sin ayuda.', 'Do not move a big piece without help.']

const GLUE: Tip = ['Usá el adhesivo con la ventana abierta y lejos del fuego.', 'Use the adhesive with the window open and away from flames.']
/** The plastic ones, like PVC. */
const NO_HEAT: Tip = ['Tampoco la calientes. También puede soltar gases tóxicos.', 'Do not heat it either. It can give off toxic gases too.']

/** What each material is like, how to work with it safely on top of its tools, and how to keep it so that it is still useful. */
export const CARE: Record<string, { like: Both; safe: Tip[]; keep: Tip }> = {
  mdf: {
    like: ['Es fibra de madera prensada. Es liso y se pinta bien. El agua lo hincha.', 'It is pressed wood fiber. It is smooth and easy to paint. Water makes it swell.'],
    safe: [EYES, GLOVES, CLAMP, FUMES],
    // https://www.woodworkingnetwork.com/best-practices-guide/gluing-laminating-veneering/how-store-handle-particleboard-mdf
    keep: ['Guardalo acostado y en un lugar seco.', 'Store it flat and somewhere dry.'],
  },
  eucalyptus: {
    like: ['Es madera firme y se puede atornillar. Con barniz dura más.', 'It is strong wood and you can use screws in it. Varnish makes it last longer.'],
    safe: [DUST, EYES, GLOVES, CLAMP],
    // Damp makes stored wood warp: https://www.woodweb.com/knowledge_base/fpl_pdfs/chapter10.pdf
    keep: ['Guardalo en un lugar seco. La humedad lo puede torcer.', 'Store it somewhere dry. Damp can make it warp.'],
  },
  plywood: {
    like: ['Son láminas de madera pegadas. Es firme y se puede atornillar. Con barniz dura más.', 'It is thin layers of wood glued together. It is strong and you can use screws in it. Varnish makes it last longer.'],
    safe: [EYES, GLOVES, CLAMP],
    // https://www.apawood.org/u450
    keep: ['Guardalo acostado, seco y separado del piso.', 'Store it flat, dry and off the floor.'],
  },
  melamine: {
    like: ['Es un tablero de madera que ya viene terminado. Se limpia con un paño. El agua hincha los cantos sin tapar.', 'It is a wood board that comes finished. You can wipe it clean. Water swells the bare edges.'],
    safe: [DUST, EYES, GLOVES, CLAMP],
    // https://pfleiderer.com/file_pim/Dokumente/product-information-melamine-faced-chipboards-storage-transp...-im0029952.pdf
    keep: ['Guardala acostada, seca y separada del piso.', 'Store it flat, dry and off the floor.'],
  },
  osb: {
    like: ['Son virutas de madera prensadas. Es firme y se puede atornillar. Sin protección el agua lo hincha.', 'It is pressed wood strands. It is strong and you can use screws in it. Without protection water makes it swell.'],
    safe: [EYES, GLOVES, CLAMP],
    // https://www.apawood.org/u450
    keep: ['Guardalo acostado, seco y separado del piso.', 'Store it flat, dry and off the floor.'],
  },
  acrylic: {
    like: ['Es un plástico que deja pasar la luz. Se limpia con un paño húmedo. Se raya con facilidad.', 'It is a plastic that lets light through. You can clean it with a damp cloth. It scratches easily.'],
    safe: [EYES, GLOVES, CLAMP, FUMES, ['No lo limpies con limpiavidrios porque se puede rajar. Alcanza con agua y jabón.', 'Do not clean it with window cleaner because it can crack. Soap and water are enough.']],
    // https://www.acrylite.co/resources/fabrication-manuals/handling-maintenance-of-acrylite
    keep: ['Guardalo con su papel protector y lejos del calor.', 'Store it with its protective film on and away from heat.'],
  },
  pvc: {
    like: ['Es un plástico muy liviano. El agua no lo daña.', 'It is a very light plastic. Water does it no harm.'],
    safe: [['Tampoco lo calientes. También puede soltar gases tóxicos.', 'Do not heat it either. It can give off toxic gases too.'], BLADE],
    // A seller asks for a cool, shaded place: https://www.hzpluswin.com/pvc--wpc-foam-board-faq
    keep: ['Guardalo en un lugar fresco y a la sombra.', 'Store it somewhere cool and out of the sun.'],
  },
  glass: {
    like: ['Deja pasar la luz y se limpia con un paño. Se rompe si se cae.', 'It lets light through and you can clean it with a cloth. It breaks if you drop it.'],
    safe: [['Llevalo parado y con las dos manos.', 'Carry it upright and with both hands.']],
    keep: ['Guardalo parado y donde nadie lo choque.', 'Store it upright and where nobody will bump into it.'],
  },
  marble: {
    // Lemon and vinegar: https://www.naturalstoneinstitute.org/consumers/care/
    like: ['Es piedra natural. Es pesado y muy firme. El limón y el vinagre lo manchan.', 'It is natural stone. It is heavy and very strong. Lemon and vinegar stain it.'],
    safe: [STONE_DUST, HEAVY],
    keep: ['Limpialo con agua y jabón neutro. Guardalo donde no reciba golpes.', 'Clean it with water and mild soap. Store it where nothing will knock it.'],
  },
  granite: {
    like: ['Es piedra natural. Es pesado y muy duro.', 'It is natural stone. It is heavy and very hard.'],
    safe: [STONE_DUST, HEAVY],
    // https://www.naturalstoneinstitute.org/consumers/care/
    keep: ['Limpialo con agua y jabón neutro. Guardalo donde no reciba golpes.', 'Clean it with water and mild soap. Store it where nothing will knock it.'],
  },
  ceramic: {
    like: ['Es duro y el agua no le hace nada. Se rompe si se cae.', 'It is hard and water does it no harm. It breaks if you drop it.'],
    safe: [STONE_DUST],
    keep: ['Guardalo donde no reciba golpes.', 'Store it where nothing will knock it.'],
  },
  fibercement: {
    like: ['Es cemento con fibras. Aguanta bien la humedad. Un golpe le puede quebrar los bordes.', 'It is cement with fibers. It stands up well to damp. A knock can break its edges.'],
    safe: [['No la cortes en tu casa. Ese polvo daña los pulmones.', 'Do not cut it at home. That dust harms the lungs.'], HEAVY],
    // https://images.thdstatic.com/catalog/pdfImages/48/483820b0-f2b7-4732-96f7-e116f00adace.pdf
    keep: ['Guardala acostada, seca y tapada. Llevala de canto.', 'Store it flat, dry and covered. Carry it on its edge.'],
  },
  aluminium: {
    like: ['Es un metal liviano que no se oxida como el hierro. Los bordes recién cortados son filosos.', 'It is a light metal that does not rust like iron. Freshly cut edges are sharp.'],
    safe: [['Sacate los guantes para usar el taladro porque se enganchan.', 'Take the gloves off to use a drill because they can get caught.'], EYES],
    // https://www.aluminum.org/sites/default/files/2021-11/WaterStainingGuidelines.pdf
    keep: ['Guardala seca. El agua entre dos chapas las mancha.', 'Store it dry. Water between two sheets stains them.'],
  },
  greyboard: {
    like: ['Es un cartón firme y liviano. La humedad lo arruina.', 'It is a firm and light cardboard. Moisture ruins it.'],
    safe: [BLADE],
    keep: ['Guardalo acostado y en un lugar seco.', 'Store it flat and somewhere dry.'],
  },
  denim: {
    like: ['Es algodón firme que viene en rollo. Lo que se comparte es un paño cortado de ese rollo. En el primer lavado se achica y destiñe.', 'It is strong cotton that comes on a roll. What people share is a length cut from that roll. In the first wash it shrinks and its color runs.'],
    safe: [['Recomendamos cortarlo con tijera. Si un taller usa láser tiene que tener el extractor prendido.', 'We recommend cutting it with scissors. If a workshop uses a laser its extractor has to be on.'], BLADE],
    // https://www.archives.gov/publications/prologue/2016/summer/preserve-textiles.html
    keep: ['Guardalo enrollado en un lugar seco y oscuro.', 'Store it rolled up somewhere dry and dark.'],
  },
  fauxleather: {
    like: ['Es una tela cubierta de plástico que viene en rollo. Lo que se comparte es un paño cortado de ese rollo. No se deshilacha tanto como el denim.', 'It is fabric covered with plastic and it comes on a roll. What people share is a length cut from that roll. It does not fray as much as denim.'],
    safe: [NO_HEAT, GLUE, BLADE],
    // https://kiwibagineers.co.nz/pages/how-to-store-care-for-and-clean-vinyl-and-pu-faux-leather
    keep: ['Guardala enrollada con el derecho hacia adentro y en un lugar seco y oscuro. Los dobleces dejan marca.', 'Store it rolled up with the good side in, somewhere dry and dark. Folds leave a mark.'],
  },
  tarp: {
    like: ['Es una malla de hilos entre dos capas de plástico y viene en rollo. Lo que se comparte es un paño cortado de ese rollo. El agua no la pasa pero entra por las costuras si no las sellás.', 'It is a mesh of threads between two layers of plastic and it comes on a roll. What people share is a length cut from that roll. Water does not go through it but it gets in at the seams unless you seal them.'],
    safe: [NO_HEAT, GLUE, BLADE],
    // https://humphrys.com/resources/product-guides/how-to-clean-vinyl-tarps
    keep: ['Guardala bien seca y a la sombra. Si queda húmeda le salen manchas de moho.', 'Store it fully dry and out of the sun. If it stays damp it gets mold stains.'],
  },
  leather: {
    like: ['Es piel de vaca curtida. Cada cuero tiene un borde irregular y no es parejo en toda su superficie. Lo que se comparte es solo el rectángulo útil marcado dentro de medio cuero.', 'It is tanned cow skin. Each hide has an irregular outline and is not even all over. What people share is only the straight useful rectangle marked inside half a hide.'],
    safe: [['Cortá sobre una tabla y en varias pasadas suaves.', 'Cut over a board and in several light passes.'], GLUE, BLADE],
    // https://www.canada.ca/en/conservation-institute/services/conservation-preservation-publications/canadian-conservation-institute-notes/care-alum-vegetable-mineral-leather.html
    keep: ['Guardalo sin doblar y lejos del sol, del calor y de la humedad.', 'Store it without folds and away from sun, heat and damp.'],
  },
}

/** A piece people throw away. What still comes out of it is worked out with our own ideas. */
export const SMALL = { w: 200, h: 200 }

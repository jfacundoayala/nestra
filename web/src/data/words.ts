type Both = readonly [string, string]

/** The words of the page, [Spanish, English]. The full list, with the names in the code, is docs/glossary.md. */
export const WORDS: readonly { title: Both; words: readonly { word: Both; means: Both }[] }[] = [
  {
    title: ['La compra', 'The order'],
    words: [
      { word: ['Compra en grupo', 'Group order'], means: ['La abre un comercio y se suman varias personas. Cada placa puede costar menos cuando se venden más.', 'A shop opens it and several people join. Each sheet can cost less when more are sold.'] },
      { word: ['Mi compra', 'My order'], means: ['Tu parte de la compra en grupo desde el depósito hasta el retiro.', 'Your part of the group order from the deposit to the pickup.'] },
      { word: ['Cerrar la compra', 'Close the group order'], means: ['Fijar el precio final. Todos recuperan su dinero si no se llegó al mínimo.', 'Fix the final price. Everyone gets their money back if the group order did not reach the minimum.'] },
      { word: ['Árbitro', 'Arbiter'], means: ['Quien decide cuando avisás un problema. Solo puede pagar al comercio y al taller o devolverte el dinero.', 'Who decides when you report a problem. All they can do is either pay the shop and the workshop or give you your money back.'] },
    ],
  },
  {
    title: ['El material', 'The material'],
    words: [
      { word: ['Placa', 'Sheet'], means: ['La tabla grande y plana de MDF, madera o acrílico tal como llega al comercio. Mide hasta 1,83 × 2,75 m y es más grande que una puerta. La placa de la demo (1200 × 800 mm) es un ejemplo chico.', 'The large flat board of MDF, wood or acrylic as it reaches the shop. It measures up to 1.83 × 2.75 m and is bigger than a door. The demo sheet (1200 × 800 mm) is a small example.'] },
      { word: ['Corte', 'Cutting'], means: ['Una placa entera no entra en un auto común y es difícil cortarla bien en casa. Un taller la corta con una sierra grande y te llevás tu pieza lista.', 'A whole sheet does not fit in an ordinary car and is hard to cut well at home. A workshop cuts it on a big saw and you take your piece home ready.'] },
      { word: ['Placa compartida', 'Shared sheet'], means: ['Una placa de madera, cartón u otro material que se reparten de 2 a 6 personas. Cuenta para el pedido del grupo recién cuando todos sus lugares están pagos.', 'One sheet of wood, cardboard or another material that 2 to 6 people divide. It counts toward the group order only when all its spots are paid.'] },
      { word: ['Lugar', 'Spot'], means: ['Una pieza de una placa compartida que una persona reserva y paga. Está libre hasta que alguien deposita.', 'One piece of a shared sheet, reserved and paid by one person. It is open until someone makes the deposit.'] },
      { word: ['Pieza', 'Piece'], means: ['El rectángulo de material que te llevás ya cortado.', 'The rectangle of material you take home already cut.'] },
      { word: ['Sobrante', 'Leftover piece'], means: ['Material que quedó de otro trabajo y todavía sirve.', 'Material left over from another job that is still useful.'] },
      { word: ['Comercio y taller', 'Shop and workshop'], means: ['El comercio vende la placa. El taller la corta.', 'The shop sells the sheet. The workshop cuts it.'] },
    ],
  },
  {
    title: ['Las secciones', 'The sections'],
    words: [
      { word: ['Cortes', 'Cut'], means: ['Cortar a medida. Calculás cómo entran tus piezas en una placa.', 'Custom cuts. You plan how your pieces fit on a sheet.'] },
      { word: ['En grupo', 'Bulk'], means: ['Comprar en grupo. Varias personas piden juntas y el precio puede bajar.', 'Group orders. Several people order together and the price can drop.'] },
      { word: ['Explorar', 'Explore'], means: ['Buscar materiales. Ves lugares libres en placas compartidas y sobrantes.', 'Find materials. You see open spots on shared sheets and leftover pieces.'] },
      { word: ['Ideas', 'Inspire'], means: ['Ideas para crear. Ves qué se puede hacer con un material y cómo cortarlo.', 'Ideas to make. You see what can be made with a material and how to cut it.'] },
    ],
  },
  {
    title: ['El dinero', 'The money'],
    words: [
      { word: ['Depósito', 'Deposit'], means: ['Lo que ponés al sumarte. Es lo máximo que podés pagar.', 'What you put in when you join. It is the most you can pay.'] },
      { word: ['Precio final', 'Final price'], means: ['Lo que pagás en total cuando la compra cierra. Lo que sobra del depósito vuelve a vos.', 'What you pay in total once the group order closes. The rest of your deposit comes back to you.'] },
      { word: ['Servicio', 'Service fee'], means: ['NESTRA gana 4 % de quien compra y 4 % de quien vende o corta. Lo gana solo si la compra se concreta.', 'NESTRA earns 4% from the buyer and 4% from whoever sells or cuts. It earns this only when an order is paid.'] },
      { word: ['USDC', 'USDC'], means: ['Un dólar digital. Acá es de prueba y no tiene valor.', 'A digital dollar. Here it is a test version with no value.'] },
    ],
  },
  {
    title: ['Lo que hay detrás', 'Behind the page'],
    words: [
      { word: ['Stellar', 'Stellar'], means: ['La red pública donde queda anotado cada paso. Hoy usamos su red de prueba.', 'The public network where each step is recorded. Today we use its test network.'] },
      { word: ['Programa en Stellar', 'Program on Stellar'], means: ['Las reglas que guardan el dinero. Nadie puede cambiarlas y eso incluye a NESTRA.', 'The rules that hold the money. Nobody can change them and that includes NESTRA.'] },
      { word: ['Cuenta de Stellar', 'Stellar account'], means: ['La que abrís con tu huella o tu cara y sin contraseña.', 'The one you open with your fingerprint or face and no password.'] },
      { word: ['Agente de IA', 'AI agent'], means: ['Un programa que ya usás y que puede tomar un lugar por vos dentro del tope que vos le des.', 'A program you already use that can take a spot for you within the limit you give it.'] },
      { word: ['Simulación', 'Simulation'], means: ['Algo que pasa solo en tu navegador. No usa Stellar ni dinero.', 'Something that happens only in your browser. It uses no Stellar and no money.'] },
    ],
  },
]

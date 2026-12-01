/**
 * Lista de personas que tienen derecho a alimentación en una fecha, para la
 * pantalla de checklist de entrega de comidas.
 *
 * GET /api/checklist-comidas?fecha=YYYY-MM-DD
 *
 * Desde el 2026-11-28 la lista NO se separa por Bodega (pedido de la
 * usuaria): sale toda la gente del día junta, y la Bodega de cada persona se
 * muestra solo como dato informativo al lado de su nombre.
 *
 * Tampoco se filtra por Área: la comida se entrega sin importar si la
 * persona es de Producción, Logística o cualquier otra área del maestro.
 */
const { leerMaestro, leerRegistros, leerTurnoSabado } = require('../../lib/googleSheets');
const { construirResumen, TODAS_LAS_AREAS } = require('../../lib/resumenAdministrador');

function fechaValida(fecha) {
  return /^\d{4}-\d{2}-\d{2}$/.test((fecha || '').trim());
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Método no permitido.' });
  }

  try {
    const { fecha } = req.query;

    if (!fechaValida(fecha)) {
      return res.status(400).json({ ok: false, error: 'Selecciona una fecha válida.' });
    }

    const [maestroCompleto, registros, cedulasTurnoSabado] = await Promise.all([
      leerMaestro(),
      leerRegistros(),
      leerTurnoSabado(),
    ]);
    const registrosDelDia = registros.filter((r) => (r.Fecha || '').trim() === fecha.trim());

    const resumen = construirResumen(TODAS_LAS_AREAS, maestroCompleto, registrosDelDia, {
      fecha,
      cedulasTurnoSabado,
    });

    // Toda la gente del día junta, de todas las bodegas.
    const conComida = resumen.programados.concat(resumen.apoyoOtrasAreas || []);

    const esperados = conComida
      .filter((p) => p.calculo && p.calculo.tieneAlimentacion && !p.calculo.requiereRevisionManual)
      .map((p) => ({
        cedula: p.cedula,
        nombre: p.nombre,
        area: p.area,
        bodega: p.bodega || '',
        horaEfectiva: p.calculo.horaEfectiva,
        // 'algo' (2h a 2h30 de extra) o 'comida' (más de 2h30). Sábado,
        // domingo y festivo siempre son comida. Confirmado el 2026-12-01.
        tipoAlimentacion: p.calculo.tipoAlimentacion || 'comida',
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));

    const revisarManual = conComida
      .filter((p) => p.calculo && p.calculo.requiereRevisionManual)
      .map((p) => ({
        cedula: p.cedula,
        nombre: p.nombre,
        area: p.area,
        bodega: p.bodega || '',
        motivo: p.calculo.motivoRevision,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));

    const totalAlgos = esperados.filter((p) => p.tipoAlimentacion === 'algo').length;
    const totalComidas = esperados.length - totalAlgos;

    return res.status(200).json({ ok: true, fecha, esperados, revisarManual, totalAlgos, totalComidas });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
}

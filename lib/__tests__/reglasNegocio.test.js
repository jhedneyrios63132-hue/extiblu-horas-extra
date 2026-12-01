const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calcularHorasYAlimentacion,
  diaDeSemana,
  horaSalidaNormalDeLaFecha,
} = require('../reglasNegocio');

// 2026-09-14 es lunes, 2026-09-15 es martes, 2026-09-19 es sábado y
// 2026-09-20 es domingo (verificado también por diaDeSemana más abajo).
//
// OJO: desde el 2026-12-01 el LUNES tiene su propia hora de salida normal
// (2:30 p.m.), así que las pruebas de "entre semana normal" usan el MARTES.

test('diaDeSemana identifica correctamente lunes, sábado y domingo', () => {
  assert.equal(diaDeSemana('2026-09-14'), 1); // lunes
  assert.equal(diaDeSemana('2026-09-19'), 6); // sábado
  assert.equal(diaDeSemana('2026-09-20'), 0); // domingo
});

test('entre semana: Asiste=No -> sin horas extra ni alimentación', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'No', horaSalidaReal: '' });
  assert.equal(r.diaTipo, 'entre_semana');
  assert.equal(r.minutosExtra, null);
  assert.equal(r.tieneAlimentacion, false);
  assert.equal(r.requiereRevisionManual, false);
});

test('martes: Asiste=Si sin hora real -> se asume hasta las 6pm, 3h extra, COMIDA', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(r.horaEfectiva, '18:00');
  assert.equal(r.minutosExtra, 180);
  assert.equal(r.horasExtraTexto, '3h 0m');
  assert.equal(r.tieneAlimentacion, true);
  assert.equal(r.tipoAlimentacion, 'comida');
});

test('martes: sale a las 16:30 (1h30 extra) -> NO alcanza alimentación', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: '16:30' });
  assert.equal(r.minutosExtra, 90);
  assert.equal(r.horasExtraTexto, '1h 30m');
  assert.equal(r.tieneAlimentacion, false);
  assert.equal(r.tipoAlimentacion, null);
});

test('martes: sale exactamente a las 17:00 (2h extra) -> ALGO (umbral inclusivo)', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: '17:00' });
  assert.equal(r.minutosExtra, 120);
  assert.equal(r.tieneAlimentacion, true);
  assert.equal(r.tipoAlimentacion, 'algo');
});

test('entre semana: hora real anterior a la salida normal -> se marca para revisión, no se asume', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: '13:00' });
  assert.equal(r.requiereRevisionManual, true);
  assert.match(r.motivoRevision, /anterior a la hora normal/);
});

test('entre semana: hora real con formato inválido -> se marca para revisión, no se asume', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: 'hasta tarde' });
  assert.equal(r.requiereRevisionManual, true);
  assert.match(r.motivoRevision, /No se pudo interpretar/);
});

test('sábado: sin hora real -> se asume hasta las 2:00pm, alimentación SÍ (llega después de las 12:30)', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-19', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(r.diaTipo, 'sabado');
  assert.equal(r.horaEfectiva, '14:00');
  assert.equal(r.minutosExtra, 8 * 60); // 6am a 2pm
  assert.equal(r.tieneAlimentacion, true);
});

test('sábado: sale a las 12:00 (antes de las 12:30) -> NO tiene alimentación aunque trabajó 6 horas', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-19', asiste: 'Si', horaSalidaReal: '12:00' });
  assert.equal(r.minutosExtra, 6 * 60);
  assert.equal(r.tieneAlimentacion, false);
});

test('sábado: sale exactamente a las 12:30 -> SÍ tiene alimentación (umbral inclusivo)', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-19', asiste: 'Si', horaSalidaReal: '12:30' });
  assert.equal(r.tieneAlimentacion, true);
});

test('sábado: Asiste=No -> sin horas extra ni alimentación', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-19', asiste: 'No', horaSalidaReal: '' });
  assert.equal(r.minutosExtra, null);
  assert.equal(r.tieneAlimentacion, false);
});

// Domingo: desde el 2026-10-24 se calcula igual que el sábado (confirmado
// por la usuaria). Antes se marcaba para revisión manual.
test('domingo: sin hora real -> se asume hasta las 2:00pm, igual que el sábado, y SÍ cuenta', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-20', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(r.diaTipo, 'domingo');
  assert.equal(r.requiereRevisionManual, false);
  assert.equal(r.horaEfectiva, '14:00');
  assert.equal(r.minutosExtra, 8 * 60); // 6am a 2pm
  assert.equal(r.tieneAlimentacion, true);
});

test('domingo: sale a las 12:00 (antes de las 12:30) -> cuenta horas pero NO alimentación', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-20', asiste: 'Si', horaSalidaReal: '12:00' });
  assert.equal(r.requiereRevisionManual, false);
  assert.equal(r.minutosExtra, 6 * 60);
  assert.equal(r.tieneAlimentacion, false);
});

test('domingo: Asiste=No -> sin horas extra ni alimentación', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-20', asiste: 'No', horaSalidaReal: '' });
  assert.equal(r.minutosExtra, null);
  assert.equal(r.tieneAlimentacion, false);
  assert.equal(r.requiereRevisionManual, false);
});

// ---- Festivos (confirmado con la usuaria el 2026-11-03) ----
// El lunes 2 de noviembre de 2026 fue festivo (Todos los Santos trasladado):
// antes se contaba como día normal de entre semana, ese fue el error que reportó.

test('festivo en lunes: se calcula con la regla de sábado, no como día normal', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-11-02', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(r.diaTipo, 'festivo');
  assert.equal(r.nombreFestivo, 'Día de Todos los Santos');
  // Regla de sábado: 6am a 2pm = 8h, no las 3h de un día entre semana.
  assert.equal(r.horaEfectiva, '14:00');
  assert.equal(r.minutosExtra, 8 * 60);
  assert.equal(r.tieneAlimentacion, true);
});

test('festivo: quien sale a las 12:00 NO lleva almuerzo', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-11-02', asiste: 'Si', horaSalidaReal: '12:00' });
  assert.equal(r.minutosExtra, 6 * 60);
  assert.equal(r.tieneAlimentacion, false);
});

test('festivo: quien sale a las 12:30 SÍ lleva almuerzo', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-11-02', asiste: 'Si', horaSalidaReal: '12:30' });
  assert.equal(r.tieneAlimentacion, true);
});

test('un lunes normal (no festivo) sigue usando la regla de entre semana', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-11-09', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(r.diaTipo, 'entre_semana');
  assert.equal(r.nombreFestivo, null);
  // Desde el 2026-12-01 los lunes se sale a las 2:30 p.m., así que de 2:30 a
  // 6:00 son 3h30 (antes eran 3h, cuando todos los días salían a las 3:00).
  assert.equal(r.minutosExtra, 3 * 60 + 30);
  assert.equal(r.horaSalidaNormal, '14:30');
});

// ---- Restricción de la hora de salida (confirmado el 2026-11-08) ----
// La jornada entra a las 6:00 a.m., así que una salida anterior es imposible.
// Estaban llegando registros como "01:00" que tocaba corregir a mano.

const { validarHoraSalida } = require('../reglasNegocio');

test('bloquea una salida a la 1 de la mañana, que fue el caso reportado', () => {
  const r = validarHoraSalida('01:00');
  assert.equal(r.valida, false);
  assert.match(r.motivo, /anterior a la hora de entrada/);
});

test('bloquea cualquier hora antes de las 6:00 a.m.', () => {
  assert.equal(validarHoraSalida('00:00').valida, false);
  assert.equal(validarHoraSalida('05:59').valida, false);
});

test('acepta desde las 6:00 a.m. en adelante, sin tope por arriba', () => {
  assert.equal(validarHoraSalida('06:00').valida, true);
  assert.equal(validarHoraSalida('16:30').valida, true);
  assert.equal(validarHoraSalida('20:00').valida, true);
  assert.equal(validarHoraSalida('23:59').valida, true);
});

test('dejar la hora vacía sigue siendo válido: significa jornada completa', () => {
  assert.equal(validarHoraSalida('').valida, true);
  assert.equal(validarHoraSalida(null).valida, true);
  assert.equal(validarHoraSalida('   ').valida, true);
});

test('una hora con formato imposible se rechaza con un mensaje claro', () => {
  assert.equal(validarHoraSalida('25:00').valida, false);
  assert.match(validarHoraSalida('abc').motivo, /formato HH:MM/);
});

// ---------------------------------------------------------------------
// Lunes con salida a las 2:30 p.m. y división algo/comida
// (confirmado con la usuaria el 2026-12-01).
// 2026-09-14 es lunes; 2026-09-15 es martes.
// ---------------------------------------------------------------------

test('horaSalidaNormalDeLaFecha: lunes 14:30, resto de la semana 15:00', () => {
  assert.equal(horaSalidaNormalDeLaFecha('2026-09-14'), '14:30'); // lunes
  assert.equal(horaSalidaNormalDeLaFecha('2026-09-15'), '15:00'); // martes
  assert.equal(horaSalidaNormalDeLaFecha('2026-09-18'), '15:00'); // viernes
});

test('lunes: las horas extra se cuentan desde las 2:30 p.m., no desde las 3:00', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-14', asiste: 'Si', horaSalidaReal: '16:30' });
  assert.equal(r.minutosExtra, 120); // 14:30 -> 16:30
  assert.equal(r.horasExtraTexto, '2h 0m');
  assert.equal(r.horaSalidaNormal, '14:30');
  assert.equal(r.tipoAlimentacion, 'algo');
});

test('lunes: saliendo a las 16:29 son 1h59 -> no alcanza nada', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-14', asiste: 'Si', horaSalidaReal: '16:29' });
  assert.equal(r.minutosExtra, 119);
  assert.equal(r.tieneAlimentacion, false);
  assert.equal(r.tipoAlimentacion, null);
});

test('lunes: 2h30 exactas (17:00) todavía es ALGO; un minuto más ya es COMIDA', () => {
  const justo = calcularHorasYAlimentacion({ fecha: '2026-09-14', asiste: 'Si', horaSalidaReal: '17:00' });
  assert.equal(justo.minutosExtra, 150);
  assert.equal(justo.tipoAlimentacion, 'algo');

  const unMinutoMas = calcularHorasYAlimentacion({ fecha: '2026-09-14', asiste: 'Si', horaSalidaReal: '17:01' });
  assert.equal(unMinutoMas.minutosExtra, 151);
  assert.equal(unMinutoMas.tipoAlimentacion, 'comida');
});

test('lunes: salir a las 14:45 (antes de 2h) no alcanza, pero NO es error', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-14', asiste: 'Si', horaSalidaReal: '14:45' });
  assert.equal(r.requiereRevisionManual, false);
  assert.equal(r.minutosExtra, 15);
  assert.equal(r.tipoAlimentacion, null);
});

test('lunes: salir a las 14:00 (antes de la salida normal del lunes) sí va a revisión', () => {
  const r = calcularHorasYAlimentacion({ fecha: '2026-09-14', asiste: 'Si', horaSalidaReal: '14:00' });
  assert.equal(r.requiereRevisionManual, true);
  assert.match(r.motivoRevision, /14:30/);
});

test('martes: 2h30 exactas (17:30) es ALGO; 17:31 ya es COMIDA', () => {
  const justo = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: '17:30' });
  assert.equal(justo.minutosExtra, 150);
  assert.equal(justo.tipoAlimentacion, 'algo');

  const unMinutoMas = calcularHorasYAlimentacion({ fecha: '2026-09-15', asiste: 'Si', horaSalidaReal: '17:31' });
  assert.equal(unMinutoMas.tipoAlimentacion, 'comida');
});

test('sábado, domingo y festivo NO se dividen: lo que aplica siempre es comida', () => {
  const sabado = calcularHorasYAlimentacion({ fecha: '2026-09-19', asiste: 'Si', horaSalidaReal: '13:00' });
  assert.equal(sabado.tipoAlimentacion, 'comida');

  const domingo = calcularHorasYAlimentacion({ fecha: '2026-09-20', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(domingo.tipoAlimentacion, 'comida');

  const festivo = calcularHorasYAlimentacion({ fecha: '2026-11-02', asiste: 'Si', horaSalidaReal: '' });
  assert.equal(festivo.tipoAlimentacion, 'comida');

  // Quien se va antes de las 12:30 no lleva nada, ni algo ni comida.
  const temprano = calcularHorasYAlimentacion({ fecha: '2026-09-19', asiste: 'Si', horaSalidaReal: '12:00' });
  assert.equal(temprano.tieneAlimentacion, false);
  assert.equal(temprano.tipoAlimentacion, null);
});

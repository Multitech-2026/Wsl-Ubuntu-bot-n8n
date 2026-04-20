/**
 * Formatea una fecha en formato largo (ejemplo: 20 de abril de 2026).
 * @param {Date} fecha La fecha a formatear.
 * @returns {string} La fecha formateada.
 */
function formatearFechaLarga(fecha) {
  const meses = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];

  const dia = fecha.getDate();
  const mes = meses[fecha.getMonth()];
  const anio = fecha.getFullYear();

  return `${dia} de ${mes} de ${anio}`;
}

module.exports = {
  formatearFechaLarga
};

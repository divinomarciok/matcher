const unaccent = require('unaccent');

function normalizeName(name) {
  if (typeof name !== 'string' || !name) {
    return null;
  }
  return unaccent(name).trim().toLowerCase();
}

module.exports = { normalizeName };

const test = require('node:test');
const assert = require('node:assert/strict');
const { createEntryService } = require('../services/entryService');

test('annulling an entry requires a reason and preserves an audit record', async () => {
  const today = new Date();
  const pad = value => String(value).padStart(2, '0');
  const fecha = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  let annulPayload = null;
  const service = createEntryService({
    userRepository: {},
    membershipRules: {},
    entryRepository: {
      findById: async () => ({ id: 9, fecha, anulado: 0 }),
      annul: async payload => {
        annulPayload = payload;
        return { changed: true };
      },
    },
  });

  const result = await service.annulEntry({ id: 9, motivo: 'Registro duplicado' });

  assert.equal(result.annulled, true);
  assert.equal(annulPayload.id, 9);
  assert.equal(annulPayload.motivo, 'Registro duplicado');
  assert.ok(annulPayload.ts);
});

for (const permanent of [0, 1]) {
  test(`expired member permanent=${permanent}: registers only permitted entries`, async () => {
    const entries = [];
    const service = createEntryService({
      userRepository: { findByCi: async () => ({ ci: '51335846', nombre: 'Amir Sholi', fecha_vencimiento: '2020-01-01', acceso_permanente: permanent }) },
      entryRepository: { create: async entry => { entries.push(entry); return { id: 1 }; } },
      membershipRules: require('../membershipRules'),
    });
    const result = await service.validateAndRegisterEntry({ ci: '51335846' });
    assert.equal(result.allowed, permanent === 1);
    assert.equal(result.entryRegistered, permanent === 1);
    assert.equal(entries.length, permanent);
  });
}

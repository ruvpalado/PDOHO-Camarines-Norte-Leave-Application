export const state = {
  ensureSchemaError: null,
  calls: 0,
};

export async function ensureSchema() {
  state.calls += 1;
  if (state.ensureSchemaError) throw state.ensureSchemaError;
}

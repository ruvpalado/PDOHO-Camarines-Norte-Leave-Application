export const state = {
  insertError: null,
  insertRows: [{ id: 42 }],
  queryError: null,
  queryRows: [],
  calls: [],
};

export const sql = (strings, ...values) => {
  state.calls.push({ sql: strings.join(''), values });
  if (state.insertError) throw state.insertError;
  return Promise.resolve({ rows: state.insertRows });
};

sql.query = (text, params) => {
  state.calls.push({ sql: text, params });
  if (state.queryError) throw state.queryError;
  return Promise.resolve({ rows: state.queryRows });
};

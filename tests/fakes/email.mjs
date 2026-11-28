export const state = {
  error: null,
  calls: [],
};

export async function sendLeaveStatusEmail(params) {
  state.calls.push(params);
  if (state.error) throw state.error;
}

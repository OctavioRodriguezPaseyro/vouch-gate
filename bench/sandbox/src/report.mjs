export function totalSessions(roles) {
  return roles.reduce((sum, role) => sum + Number(role.sessions ?? 0), 0);
}

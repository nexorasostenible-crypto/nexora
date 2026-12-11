export const personRoles = ['citizen', 'recycler'];
export const organizationRoles = ['collection', 'entrepreneur', 'buyer', 'logistics'];
export const registrationRoles = [...personRoles, ...organizationRoles];

export function rebuskaWorkspaceRole(assigned, approved, operatorEnabled, workspace, administrator) {
  const legacyRole = assigned ?? approved ?? 'citizen';
  const canOperate = !administrator && (Boolean(operatorEnabled) || legacyRole === 'operator');
  const personalRole = assigned && assigned !== 'operator' ? assigned
    : approved && approved !== 'operator' ? approved : 'citizen';
  return {
    canOperate,
    role: administrator ? 'admin' : workspace === 'punto' && canOperate ? 'operator'
      : workspace === 'cuenta' || workspace === 'punto' ? personalRole : legacyRole,
  };
}

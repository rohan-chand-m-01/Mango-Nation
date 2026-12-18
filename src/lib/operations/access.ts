export function isAdminOnly(roles?: readonly string[] | null) {
  return roles?.length === 1 && roles[0] === "admin";
}

export function canAccess(area:"account"|"seller"|"admin",roles:readonly string[]|null) {
  if(!roles)return false;
  if(isAdminOnly(roles))return area==="admin";
  if(area==="account")return true;
  return roles.includes(area);
}

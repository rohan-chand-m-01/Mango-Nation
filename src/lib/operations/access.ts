export function canAccess(area:"account"|"seller"|"admin",roles:readonly string[]|null) {
  if(!roles)return false;
  if(area==="account")return true;
  return roles.includes(area);
}

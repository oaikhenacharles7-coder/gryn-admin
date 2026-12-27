// Return destinations are fixed CRM routes, never arbitrary URLs or external hosts.
export const workspaceRoutes=Object.freeze(['dashboard','leads','applications','chat','visa','payments','tasks','notifications','reports','email','staff','enquiries']);
export function safeWorkspaceRoute(route){return workspaceRoutes.includes(route)?route:'dashboard';}
export function safeWorkspacePortal(portal){return portal==='staff'?'staff':'admin';}
export function workspaceIntent(pathname,hash){return {portal:pathname.includes('staff')?'staff':'admin',route:safeWorkspaceRoute(String(hash||'').replace(/^#/,''))};}
export function workspaceAuthPath(page,{portal,route}){
 if(!['login','mfa'].includes(page))throw Error('Unknown authentication page.');
 const params=new URLSearchParams({portal:safeWorkspacePortal(portal),route:safeWorkspaceRoute(route)});
 return (page==='login'?'/index.html':'/mfa.html')+'?'+params;
}
export function workspacePath(portal,route){return (safeWorkspacePortal(portal)==='staff'?'/staff.html':'/dashboard.html')+'#'+safeWorkspaceRoute(route);}
export function readWorkspaceIntent(search){const params=new URLSearchParams(search);return {portal:safeWorkspacePortal(params.get('portal')),route:safeWorkspaceRoute(params.get('route'))};}

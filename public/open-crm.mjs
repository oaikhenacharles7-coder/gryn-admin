const params=new URLSearchParams(location.search),routes=new Set(["dashboard","leads","applications","chat","visa","payments","tasks","notifications","reports","email","staff","enquiries"]);
const route=routes.has(params.get('route'))?params.get('route'):'dashboard';
const portal=params.get('portal')==='staff'?'staff':'admin';
document.querySelector('#native').href='giicrm://open/'+route+("?portal="+portal);
document.querySelector('#web').href=(portal==='staff'?'/staff.html':'/dashboard.html')+'#'+route;

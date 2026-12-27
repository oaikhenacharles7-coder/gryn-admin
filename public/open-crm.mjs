import {readWorkspaceIntent,workspacePath} from './workspace-return.mjs';
const {portal,route}=readWorkspaceIntent(location.search);
document.querySelector('#native').href='giicrm://open/'+route+'?portal='+portal;
document.querySelector('#web').href=workspacePath(portal,route);

import { feature } from './feature-loader.mjs';
export function mountWorkspaceTools({ root, apiRoot, cases, context }) {
  if (
    !root ||
    ![
      'leads',
      'applications',
      'dashboard',
      'admin',
      'settings',
      'new',
      'university',
      'payments',
      'reports',
      'interview',
      'chat',
    ].includes(context) ||
    root.querySelector('[data-workspace-tools]')
  )
    return;
  const bar = document.createElement('div');
  bar.dataset.workspaceTools = '';
  bar.className = 'inline-actions';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent =
    context === 'payments'
      ? 'Funding plans & reconciliation'
      : context === 'reports'
        ? 'Application & source insights'
        : 'GII Bot & application support';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const { openTools } = await feature('tools');
      if (button.isConnected) await openTools({ apiRoot, cases, context });
    } catch {
      button.textContent = 'Could not open tools. Try again';
    } finally {
      button.disabled = false;
    }
  });
  bar.append(button);
  root.prepend(bar);
}

const menu = document.querySelector('#menu');
const options = document.querySelector('#workspace-options');
menu.addEventListener('click', () => {
  options.hidden = !options.hidden;
  menu.setAttribute('aria-expanded', String(!options.hidden));
});
document.querySelector('#personal').addEventListener('click', () => {
  document.querySelector('#workspace-dialog').showModal();
});
document.querySelector('#team').addEventListener('click', () => {
  options.hidden = true;
  menu.setAttribute('aria-expanded', 'false');
});

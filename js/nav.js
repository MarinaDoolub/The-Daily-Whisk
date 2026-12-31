// navigation script
// This script manages the navigation between different pages of the application and handles user login state.
const showPage = (pageId) => {
  const page = document.getElementById(pageId);
  if (!page || !page.classList.contains('page') ||
      (page.classList.contains('logged-in') && page.classList.contains('hidden')) ||
      (page.classList.contains('logged-out') && page.classList.contains('hidden'))) {
    return;
  }

  // Hide all pages and show the selected page
  page.classList.remove('hidden');
  document.querySelectorAll('.page').forEach((section) => {
    section.classList.toggle('is-active', section === page);
  });
  // Update the navigation buttons to reflect the current page
  document.querySelectorAll('nav button[data-page]').forEach((button) => {
    if (button.dataset.page === pageId) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  });
  // Scroll to the top of the page smoothly
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (pageId === 'contents') {
    document.dispatchEvent(new Event('contents:show'));
  }
};

//  show or hide the tools sidebar
const toolsSidebar = document.getElementById('tools-sidebar');
const toolsToggle = document.getElementById('tools-toggle');

const setToolsSidebarVisible = (visible) => {
  toolsSidebar.classList.toggle('hidden', !visible);
  toolsToggle.setAttribute('aria-expanded', String(visible));
  toolsToggle.textContent = visible ? 'Hide Baking Tools' : 'Show Baking Tools';
};

//  Event listener for the tools toggle button
toolsToggle.addEventListener('click', () => {
  setToolsSidebarVisible(toolsSidebar.classList.contains('hidden'));
});

//  Event listeners for navigation buttons
document.querySelectorAll('button[data-page]').forEach((button) => {
  button.addEventListener('click', () => showPage(button.dataset.page));
});

//  Event listener for the logo click to navigate to the home page
let navStateChanged = false;

//  Update the navigation based on the user's login state
const updateNav = (loggedIn) => {
  navStateChanged = true;
  document.querySelectorAll('.logged-in').forEach((el) => el.classList.toggle('hidden', !loggedIn));
  document.querySelectorAll('.logged-out').forEach((el) => el.classList.toggle('hidden', loggedIn));
  setToolsSidebarVisible(false);
};

//  Check the user's login state when the page loads and update the navigation accordingly
const checkLogin = async () => {
  const response = await fetch('/M01085595/login');
  const data = await response.json();
  if (!navStateChanged) {
    updateNav(data.loggedIn);
  }
};
checkLogin();
//  Event listener for the logout button
document.getElementById('logout-button').addEventListener('click', async () => {
  await fetch('/M01085595/login', { method: 'DELETE' });
  updateNav(false);
  showPage('home');
});
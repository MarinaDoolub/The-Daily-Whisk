//contents script
// This script handles the rendering of community posts and the filtering of posts by category.
const contentsList = document.getElementById('contents-list');
const contentsMessage = document.getElementById('contents-message');
const categoryFilters = document.querySelectorAll('.recipe-category-filter');
let activeCategory = 'all';

// Function to apply the category filter to the list of posts
const applyCategoryFilter = () => {
  const cards = contentsList.querySelectorAll('.social-post-card');
  let visibleCount = 0;

  // Loop through each card and toggle its visibility based on the active category
  cards.forEach((card) => {
    const isVisible = activeCategory === 'all' || card.dataset.category === activeCategory;
    card.classList.toggle('hidden', !isVisible);
    visibleCount += Number(isVisible);
  });

  // Update the contents message based on the number of visible posts
  if (cards.length > 0) {
    contentsMessage.textContent = visibleCount === 0
      ? `No recipes in ${activeCategory} yet.`
      : '';
  }
};

// Function to load community posts from the server
const loadContents = async () => {
  contentsList.replaceChildren();
  contentsMessage.textContent = 'Loading community posts...';

  // Fetch the posts from the server with no caching
  try {
    const response = await fetch('/M01085595/contents?q=', { cache: 'no-store' });
    const posts = await response.json();

    // Handle the response based on its status and content
    if (!response.ok) {
      contentsMessage.textContent = posts.message || 'Could not load community posts.';
      return;
    }

    // If there are no posts, display a message indicating that
    if (posts.length === 0) {
      contentsMessage.textContent = 'No posts have been shared yet.';
      return;
    }

    // Clear the contents message and render each post in the list
    contentsMessage.textContent = '';
    posts.forEach((post) => contentsList.appendChild(renderSocialPost(post, contentsMessage, { compact: true })));
    applyCategoryFilter();
    // Dispatch a custom event to indicate that the contents have been loaded
  } catch (error) {
    console.error('Contents request failed:', error);
    contentsMessage.textContent = 'Could not connect to the server. Please try again.';
  }
};
// Listen for the custom event to load contents when the page is shown
document.addEventListener('contents:show', loadContents);

// Add event listeners to category filter buttons to update the active category and apply the filter
categoryFilters.forEach((button) => {
  button.addEventListener('click', () => {
    activeCategory = button.dataset.category;
    categoryFilters.forEach((filter) => {
      const selected = filter === button;
      filter.classList.toggle('is-selected', selected);
      filter.setAttribute('aria-pressed', String(selected));
    });
    applyCategoryFilter();
  });
});
// Listen for the custom event to refresh contents when the page is shown
document.addEventListener('contents:refresh', () => {
  if (!document.getElementById('contents').classList.contains('hidden')) {
    loadContents();
  }
});

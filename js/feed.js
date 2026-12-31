// feed script
// This script handles the rendering of the user's feed and suggested users to follow.
const feedList = document.getElementById('feed-list');
const feedMessage = document.getElementById('feed-message');
const feedSuggestionsList = document.getElementById('feed-suggestions-list');
const feedSuggestionsMessage = document.getElementById('feed-suggestions-message');

// Function to render a suggested user card
const renderSuggestedUser = (user) => {
  const card = document.createElement('article');
  card.className = 'feed-suggestion-card';

  // Create the identity section with the user's avatar and username
  const identity = document.createElement('div');
  identity.className = 'feed-suggestion-user';
  identity.appendChild(createProfileAvatar(user.username));
  // Create the username element and append it to the identity section
  const username = document.createElement('strong');
  username.textContent = user.username;
  identity.appendChild(username);

  // Create the follow button and handle the follow action
  const followButton = document.createElement('button');
  followButton.type = 'button';
  followButton.className = 'social-action';
  followButton.textContent = 'Follow';
  followButton.addEventListener('click', async () => {
    followButton.disabled = true;
    feedSuggestionsMessage.textContent = '';

    // Send a POST request to follow the user and handle the response
    try {
      const response = await fetch(`/M01085595/follow/${encodeURIComponent(user.username)}`, {
        method: 'POST'
      });
      const data = await response.json();
      // Handle the response based on its status and content
      if (!response.ok) {
        feedSuggestionsMessage.textContent = data.message || data.error || 'Could not follow this baker.';
        return;
      }
      // If the follow action is successful, reload the feed and dispatch an event to refresh the account
      await loadFeed();
      document.dispatchEvent(new Event('account:refresh'));
    } catch (error) {
      console.error('Follow request failed:', error);
      feedSuggestionsMessage.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      followButton.disabled = false;
    }
  });
// Append the identity section and follow button to the card and return it
  card.append(identity, followButton);
  return card;
};
// Function to load suggested users to follow from the server
const loadSuggestedUsers = async () => {
  feedSuggestionsList.replaceChildren();
  feedSuggestionsMessage.textContent = 'Finding bakers to follow...';
  /// Fetch the suggested users from the server with no caching
  try {
    const response = await fetch('/M01085595/feed/suggestions', { cache: 'no-store' });
    const users = await response.json();

    // Handle the response based on its status and content
    if (!response.ok) {
      feedSuggestionsMessage.textContent = users.message || 'Could not load suggested bakers.';
      return;
    }
    // If there are no suggested users, display a message indicating that
    if (users.length === 0) {
      feedSuggestionsMessage.textContent = 'You are following everyone in the community.';
      return;
    }
    // Clear the suggestions message and render each suggested user in the list
    feedSuggestionsMessage.textContent = '';
    users.forEach((user) => feedSuggestionsList.appendChild(renderSuggestedUser(user)));
  } catch (error) {
    console.error('Suggested users request failed:', error);
    feedSuggestionsMessage.textContent = 'Could not connect to the server. Please try again.';
  }
};

// Function to load feed posts from the server
const loadFeedPosts = async () => {
  feedList.replaceChildren();
  feedMessage.textContent = 'Loading posts...';

  // Fetch the feed posts from the server with no caching
  try {
    const response = await fetch('/M01085595/feed', { cache: 'no-store' });
    const posts = await response.json();

    // Handle the response based on its status and content
    if (!response.ok) {
      feedMessage.textContent = posts.message || 'Could not load your feed.';
      return;
    }
    // If there are no posts, display a message indicating that
    if (posts.length === 0) {
      feedMessage.textContent = 'No posts from people you follow yet.';
      return;
    }
    // Clear the feed message and render each post in the list
    feedMessage.textContent = '';
    posts.forEach((post) => feedList.appendChild(renderSocialPost(post, feedMessage, { compact: true })));
    // Dispatch a custom event to indicate that the feed has been loaded
  } catch (error) {
    console.error('Feed request failed:', error);
    feedMessage.textContent = 'Could not connect to the server. Please try again.';
  }
};

// Function to load both feed posts and suggested users concurrently
const loadFeed = async () => {
  await Promise.all([loadFeedPosts(), loadSuggestedUsers()]);
};

// Add event listeners to the feed button and custom events to load and refresh the feed
document.querySelector('button[data-page="feed"]')
  .addEventListener('click', loadFeed);

// Listen for the custom event to load feed when the page is shown
document.addEventListener('feed:refresh', () => {
  if (!document.getElementById('feed').classList.contains('hidden')) {
    loadFeed();
  }
});

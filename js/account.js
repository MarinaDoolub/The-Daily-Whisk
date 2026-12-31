// Account page JavaScript
// This script handles loading the user's account information, editing their profile, and managing their posts.
const accountMessage = document.getElementById('account-message');
const accountTitle = document.getElementById('account-title');
const accountBio = document.getElementById('account-bio');
const accountAvatar = document.getElementById('account-avatar');
const accountEditForm = document.getElementById('account-edit-form');
const accountEditBio = document.getElementById('account-edit-bio');
const accountEditMessage = document.getElementById('account-edit-message');
const editProfileButton = document.getElementById('edit-profile-button');
const followersList = document.getElementById('followers-list');
const followingList = document.getElementById('following-list');
const accountPostsList = document.getElementById('account-posts-list');

// Function to render a list of names (followers or following) in the account page
const renderNames = (list, names, emptyMessage) => {
  list.replaceChildren();

  // If there are no names, display a message indicating that the list is empty
  if (names.length === 0) {
    const emptyItem = document.createElement('li');
    emptyItem.textContent = emptyMessage;
    list.appendChild(emptyItem);
    return;
  }
  // Otherwise, create a list item for each name and append it to the list
  names.forEach((name) => {
    const item = document.createElement('li');
    item.textContent = name;
    list.appendChild(item);
  });
};

// Function to render the post management section for each post in the account page
const renderPostManagement = (post) => {
  const management = document.createElement('div');
  management.className = 'account-post-management';

// Create the edit and delete buttons for the post
  const actions = document.createElement('div');
  actions.className = 'account-post-actions';

// Create the edit button for the post
  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'social-action';
  editButton.textContent = 'Edit post';
  editButton.setAttribute('aria-expanded', 'false');

// Create the delete button for the post
  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'social-action account-post-delete';
  deleteButton.textContent = 'Delete post';
  deleteButton.setAttribute('aria-expanded', 'false');

// Create the delete confirmation section for the post
  const deleteConfirmation = document.createElement('div');
  deleteConfirmation.id = `delete-confirmation-${post._id}`;
  deleteConfirmation.className = 'account-post-delete-confirmation hidden';
  deleteConfirmation.setAttribute('role', 'group');
  deleteButton.setAttribute('aria-controls', deleteConfirmation.id);

// Create the delete confirmation message for the post
  const deleteConfirmationMessage = document.createElement('p');
  deleteConfirmationMessage.textContent = 'Delete this post? This cannot be undone.';
  deleteConfirmationMessage.id = `${deleteConfirmation.id}-message`;
  deleteConfirmation.setAttribute('aria-labelledby', deleteConfirmationMessage.id);

// Create the delete confirmation actions (confirm and cancel buttons) for the post
  const deleteConfirmationActions = document.createElement('div');
  deleteConfirmationActions.className = 'account-post-actions';

// Create the confirm delete button for the post
  const confirmDeleteButton = document.createElement('button');
  confirmDeleteButton.type = 'button';
  confirmDeleteButton.className = 'social-action account-post-delete';
  confirmDeleteButton.textContent = 'Confirm delete';

// Create the cancel delete button for the post
  const cancelDeleteButton = document.createElement('button');
  cancelDeleteButton.type = 'button';
  cancelDeleteButton.className = 'button-secondary';
  cancelDeleteButton.textContent = 'Cancel';
  deleteConfirmationActions.append(confirmDeleteButton, cancelDeleteButton);
  deleteConfirmation.append(deleteConfirmationMessage, deleteConfirmationActions);

// Create the edit post form for the post
  const form = document.createElement('form');
  form.className = 'account-post-edit-form hidden';

// Create the title input field for the edit post form
  const titleId = `edit-post-title-${post._id}`;
  const titleLabel = document.createElement('label');
  titleLabel.htmlFor = titleId;
  titleLabel.textContent = 'Title';
  const titleInput = document.createElement('input');
  titleInput.id = titleId;
  titleInput.type = 'text';
  titleInput.required = true;
  titleInput.value = post.title;

// Create the text input field for the edit post form
  const textId = `edit-post-text-${post._id}`;
  const textLabel = document.createElement('label');
  textLabel.htmlFor = textId;
  textLabel.textContent = 'Caption or recipe';
  const textInput = document.createElement('textarea');
  textInput.id = textId;
  textInput.rows = 5;
  textInput.required = true;
  textInput.value = post.text;

// Create the form actions (save and cancel buttons) for the edit post form
  const formActions = document.createElement('div');
  formActions.className = 'account-edit-actions';
  const saveButton = document.createElement('button');
  saveButton.type = 'submit';
  saveButton.className = 'button-primary';
  saveButton.textContent = 'Save post';

// Create the cancel button for the edit post form
  const cancelButton = document.createElement('button');
  cancelButton.type = 'button';
  cancelButton.className = 'button-secondary';
  cancelButton.textContent = 'Cancel';

// Create the form message element for the edit post form
  const formMessage = document.createElement('p');
  formMessage.className = 'form-message';
  formMessage.setAttribute('aria-live', 'polite');
  formActions.append(saveButton, cancelButton);
  form.append(titleLabel, titleInput, textLabel, textInput, formActions, formMessage);

// Add event listeners for the edit and delete buttons, as well as the edit post form
  editButton.addEventListener('click', () => {
    const isOpening = form.classList.contains('hidden');
    if (isOpening) {
      titleInput.value = post.title;
      textInput.value = post.text;
      formMessage.textContent = '';
    }
    form.classList.toggle('hidden', !isOpening);
    editButton.setAttribute('aria-expanded', String(isOpening));
  });

// Add event listener for the cancel button in the edit post form
  cancelButton.addEventListener('click', () => {
    form.classList.add('hidden');
    editButton.setAttribute('aria-expanded', 'false');
  });

// Add event listener for the edit post form submission
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const text = textInput.value.trim();
    // Validate that both title and text are provided before proceeding with the update
    if (!title || !text) {
      formMessage.textContent = 'Enter a title and caption or recipe.';
      return;
    }

    saveButton.disabled = true;
    formMessage.textContent = 'Saving your post...';

    // Send a PATCH request to update the post on the server
    try {
      const response = await fetch(`/M01085595/contents/${encodeURIComponent(post._id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, text })
      });
      const data = await response.json();

      // If the response is not OK, display an error message and return early
      if (!response.ok) {
        formMessage.textContent = data.message || 'Could not update your post.';
        return;
      }
      // If the update is successful, reload the account information and refresh the contents and feed
      await loadAccount();
      accountMessage.textContent = 'Post updated.';
      document.dispatchEvent(new Event('contents:refresh'));
      document.dispatchEvent(new Event('feed:refresh'));
    } catch (error) {
      console.error('Post update failed:', error);
      formMessage.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      saveButton.disabled = false;
    }
  });

// Add event listener for the delete button to toggle the delete confirmation section
  deleteButton.addEventListener('click', () => {
    const isOpening = deleteConfirmation.classList.contains('hidden');
    deleteConfirmation.classList.toggle('hidden', !isOpening);
    deleteButton.setAttribute('aria-expanded', String(isOpening));
    if (isOpening) {
      confirmDeleteButton.focus();
    }
  });

// Add event listener for the cancel delete button to hide the delete confirmation section
  cancelDeleteButton.addEventListener('click', () => {
    deleteConfirmation.classList.add('hidden');
    deleteButton.setAttribute('aria-expanded', 'false');
    deleteButton.focus();
  });

// Add event listener for the confirm delete button to send a DELETE request to the server
  confirmDeleteButton.addEventListener('click', async () => {
    confirmDeleteButton.disabled = true;
    cancelDeleteButton.disabled = true;
    deleteButton.disabled = true;
    accountMessage.textContent = 'Deleting your post...';

    // Send a DELETE request to remove the post from the server
    try {
      const response = await fetch(`/M01085595/contents/${encodeURIComponent(post._id)}`, {
        method: 'DELETE'
      });
      const data = await response.json();

      // If the response is not OK, display an error message and return early
      if (!response.ok) {
        accountMessage.textContent = data.message || 'Could not delete your post.';
        return;
      }

      await loadAccount();
      accountMessage.textContent = 'Post deleted.';
      document.dispatchEvent(new Event('contents:refresh'));
      document.dispatchEvent(new Event('feed:refresh'));
    } catch (error) {
      console.error('Post deletion failed:', error);
      accountMessage.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      confirmDeleteButton.disabled = false;
      cancelDeleteButton.disabled = false;
      deleteButton.disabled = false;
    }
  });
  // Append the edit and delete buttons to the actions container, and then append the actions, delete confirmation, and edit form to the management container
  actions.append(editButton, deleteButton);
  management.append(actions, deleteConfirmation, form);
  return management;
};

// Function to load the user's account information from the server and update the account page
const loadAccount = async () => {
  accountMessage.textContent = 'Loading your account...';
  accountTitle.textContent = 'Loading account...';
  accountBio.textContent = '';
  accountAvatar.textContent = '?';
  document.getElementById('followers-count').textContent = '0';
  document.getElementById('following-count').textContent = '0';
  document.getElementById('posts-count').textContent = '0';
  followersList.replaceChildren();
  followingList.replaceChildren();
  accountPostsList.replaceChildren();

  // Send a GET request to retrieve the user's account information from the server
  try {
    const response = await fetch('/M01085595/account', { cache: 'no-store' });
    const data = await response.json();

    if (!response.ok) {
      accountMessage.textContent = data.message || 'Could not load your account.';
      return;
    }

    // Update the account page with the retrieved account information
    accountTitle.textContent = data.username;
    accountAvatar.textContent = getProfileInitials(data.username);
    accountBio.textContent = data.bio || 'No bio yet.';
    accountEditBio.value = data.bio || '';
    document.getElementById('followers-count').textContent = String(data.followers.length);
    document.getElementById('following-count').textContent = String(data.following.length);
    document.getElementById('posts-count').textContent = String(data.posts.length);
    renderNames(followersList, data.followers, 'No followers yet.');
    renderNames(followingList, data.following, 'You are not following anyone yet.');
    accountPostsList.replaceChildren();

    // If the user has not shared any posts, display a message indicating that there are no posts
    if (data.posts.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.textContent = 'You have not shared any posts yet.';
      accountPostsList.appendChild(emptyMessage);
    } else {
      data.posts.forEach((post) => {
        const card = renderSocialPost(post, accountMessage, { compact: true });
        const management = renderPostManagement(post);
        const details = card.querySelector('.post-disclosure');
        const comments = details.querySelector('.post-comment-section');
        details.insertBefore(management, comments);
        accountPostsList.appendChild(card);
      });
    }
    // Clear any previous messages after successfully loading the account information
    accountMessage.textContent = '';
  } catch (error) {
    console.error('Account request failed:', error);
    accountMessage.textContent = 'Could not connect to the server. Please try again.';
  }
};

// Function to toggle the visibility of a list (followers or following) when the corresponding button is clicked
const toggleNameList = (buttonId, list) => {
  const button = document.getElementById(buttonId);
  button.addEventListener('click', () => {
    const isOpening = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(isOpening));
    list.classList.toggle('hidden', !isOpening);
  });
};

// Initialize the account page by loading the user's account information and setting up event listeners for toggling the followers and following lists
toggleNameList('followers-toggle', followersList);
toggleNameList('following-toggle', followingList);

// Event listener for the "Edit profile" button to toggle the visibility of the profile edit form
editProfileButton.addEventListener('click', () => {
  const isOpening = accountEditForm.classList.contains('hidden');
  accountEditForm.classList.toggle('hidden', !isOpening);
  editProfileButton.setAttribute('aria-expanded', String(isOpening));
  accountEditMessage.textContent = '';
  if (isOpening) {
    accountEditBio.value = accountBio.textContent === 'No bio yet.' ? '' : accountBio.textContent;
    accountEditBio.focus();
  }
});

// Event listener for the "Cancel" button in the profile edit form to hide the form and reset the "Edit profile" button state
document.getElementById('cancel-profile-edit').addEventListener('click', () => {
  accountEditForm.classList.add('hidden');
  editProfileButton.setAttribute('aria-expanded', 'false');
});

// Event listener for the profile edit form submission to send a PATCH request to update the user's bio on the server
accountEditForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const bio = accountEditBio.value.trim();
  const saveButton = accountEditForm.querySelector('button[type="submit"]');
  saveButton.disabled = true;
  accountEditMessage.textContent = 'Saving your profile...';

  // Send a PATCH request to update the user's bio on the server
  try {
    const response = await fetch('/M01085595/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bio })
    });
    const data = await response.json();

    // If the response is not OK, display an error message and return early
    if (!response.ok) {
      accountEditMessage.textContent = data.message || 'Could not update your profile.';
      return;
    }

    // If the update is successful, update the account page with the new bio and hide the edit form
    accountBio.textContent = data.bio || 'No bio yet.';
    accountEditForm.classList.add('hidden');
    editProfileButton.setAttribute('aria-expanded', 'false');
    accountMessage.textContent = data.message || 'Profile updated.';
  } catch (error) {
    console.error('Profile update failed:', error);
    accountEditMessage.textContent = 'Could not connect to the server. Please try again.';
  } finally {
    saveButton.disabled = false;
  }
});

// Event listeners to load the account page when the "Account" button is clicked or when the account needs to be refreshed
document.querySelector('button[data-page="account"]')
  .addEventListener('click', loadAccount);

// Event listener to refresh the account page when the "account:refresh" event is dispatched
document.addEventListener('account:refresh', () => {
  if (!document.getElementById('account').classList.contains('hidden')) {
    loadAccount();
  }
});

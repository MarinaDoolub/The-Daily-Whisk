// social post script
// This script handles the rendering of social posts, including likes, comments, and media content.
const getProfileInitials = (username) => {
  const parts = String(username || '').trim().split(/[\s._-]+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || '?';
};

// Function to create a profile avatar element with initials
const createProfileAvatar = (username) => {
  const avatar = document.createElement('span');
  avatar.className = 'profile-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  const initials = getProfileInitials(username);
  avatar.textContent = initials || '?';
  return avatar;
};

// Function to render a social post card
const renderSocialPost = (post, messageElement, { compact = false } = {}) => {
  post.likes = Array.isArray(post.likes) ? post.likes : [];
  post.comments = Array.isArray(post.comments) ? post.comments : [];

  // Create the main card element for the social post
  const card = document.createElement('article');
  card.className = 'social-post-card';
  if (compact) {
    card.classList.add('social-post-preview');
  }
  // Set the category data attribute for filtering purposes
  const category = post.category || 'Other';
  card.dataset.category = category;

  // Create and append the title, category badge, author info, date, text, media content, likes, like button, and comments section
  const title = document.createElement('h4');
  title.textContent = post.title;

  const categoryBadge = document.createElement('span');
  categoryBadge.className = 'post-category';
  categoryBadge.textContent = category;

  const author = document.createElement('div');
  author.className = 'post-author';
  author.appendChild(createProfileAvatar(post.username));

  const authorName = document.createElement('span');
  authorName.textContent = post.username;
  author.appendChild(authorName);

  const date = document.createElement('p');
  date.className = 'post-date';
  const createdAt = new Date(post.createdAt);
  date.textContent = Number.isNaN(createdAt.getTime()) ? '' : createdAt.toLocaleDateString();

  const meta = document.createElement('div');
  meta.className = 'post-meta';
  meta.append(author, date);

  const text = document.createElement('p');
  text.className = 'post-text';
  text.textContent = post.text;

  // Determine the media content to display based on the post's media type
  const media = post.media || post.image;
  let mediaContent;
  if (media && post.mediaType === 'video') {
    const mediaContainer = document.createElement('div');
    mediaContainer.className = 'post-video-container';
    const video = document.createElement('video');
    video.src = `/M01085595/uploads/${encodeURIComponent(media)}`;
    video.className = 'post-video';
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label', post.title);

    // Create a mute/unmute button for the video
    const muteButton = document.createElement('button');
    muteButton.type = 'button';
    muteButton.className = 'social-action post-mute-button';
    muteButton.textContent = 'Mute video';
    muteButton.setAttribute('aria-pressed', 'false');

    const updateMuteButton = () => {
      muteButton.textContent = video.muted ? 'Unmute video' : 'Mute video';
      muteButton.setAttribute('aria-pressed', String(video.muted));
    };
    video.addEventListener('volumechange', updateMuteButton);
    muteButton.addEventListener('click', () => {
      video.muted = !video.muted;
    });

    // Initialize the mute button state
    mediaContainer.append(video, muteButton);
    mediaContent = mediaContainer;
  } else if (media) {
    const image = document.createElement('img');
    image.src = `/M01085595/uploads/${encodeURIComponent(media)}`;
    image.alt = post.title;
    image.classList.add('post-image');
    mediaContent = image;
  } else {
    // If no media is provided, create a placeholder element to indicate that the post is "Fresh from the oven"
    const placeholder = document.createElement('div');
    placeholder.className = 'post-image-placeholder';
    placeholder.setAttribute('aria-hidden', 'true');
    placeholder.textContent = 'Fresh from the oven';
    mediaContent = placeholder;
  }

  // Create and append the likes count and like/unlike button
  const likes = document.createElement('p');
  likes.className = 'post-like-count';
  likes.textContent = `${post.likes.length} ${post.likes.length === 1 ? 'like' : 'likes'}`;

  // Create and append the like/unlike button with event listener for liking/unliking the post
  const likeButton = document.createElement('button');
  likeButton.type = 'button';
  likeButton.className = 'social-action';
  likeButton.textContent = post.liked ? 'Unlike' : 'Like';
  likeButton.setAttribute('aria-pressed', String(Boolean(post.liked)));
  likeButton.addEventListener('click', async () => {
    likeButton.disabled = true;

    // Send a like/unlike request to the server for the specific post
    try {
      const response = await fetch(`/M01085595/contents/${encodeURIComponent(post._id)}/like`, {
        method: post.liked ? 'DELETE' : 'POST'
      });
      const data = await response.json();

      // Handle the response from the server for liking/unliking the post
      if (!response.ok) {
        messageElement.textContent = data.message || 'Could not update your like.';
        return;
      }

      // Update the post's liked status and the like button text based on the server response
      post.liked = data.liked;
      likeButton.textContent = post.liked ? 'Unlike' : 'Like';
      likeButton.setAttribute('aria-pressed', String(post.liked));
      likes.textContent = `${data.likes} ${data.likes === 1 ? 'like' : 'likes'}`;
      messageElement.textContent = '';
    } catch (error) {
      console.error('Like request failed:', error);
      messageElement.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      likeButton.disabled = false;
    }
  });

  // Create a container for the post actions (likes and like button)
  const actions = document.createElement('div');
  actions.className = 'post-actions';
  actions.append(likes, likeButton);

  // Create and append the comments section for the post
  const comments = renderCommentSection(post);
  if (compact) {
    const details = document.createElement('details');
    details.className = 'post-disclosure';

    // Create and append the summary element for the compact view of the post
    const summary = document.createElement('summary');
    summary.className = 'post-preview-summary';

    // Create and append the media preview for the compact view of the post
    const previewMedia = document.createElement(media && post.mediaType !== 'video' ? 'img' : 'span');
    previewMedia.className = 'post-preview-media';
    if (media && post.mediaType !== 'video') {
      previewMedia.src = `/M01085595/uploads/${encodeURIComponent(media)}`;
      previewMedia.alt = '';
    } else {
      previewMedia.textContent = media ? 'Video post' : 'Fresh from the oven';
      previewMedia.setAttribute('aria-hidden', 'true');
    }

    // Create and append the title, byline, text preview, and cue to view the full post for the compact view
    const previewTitle = document.createElement('span');
    previewTitle.className = 'post-preview-title';
    previewTitle.textContent = post.title;

    // Create and append the byline for the compact view of the post
    const previewByline = document.createElement('span');
    previewByline.className = 'post-preview-byline';

    const previewAuthor = document.createElement('span');
    previewAuthor.className = 'post-preview-author';
    previewAuthor.append(createProfileAvatar(post.username));

    const previewAuthorName = document.createElement('span');
    previewAuthorName.textContent = post.username;
    previewAuthor.appendChild(previewAuthorName);

    const previewDate = document.createElement('span');
    previewDate.textContent = date.textContent;
    previewByline.append(previewAuthor, previewDate);

    const previewText = document.createElement('span');
    previewText.className = 'post-preview-text';
    const textContent = String(post.text || '').trim();
    previewText.textContent = textContent.length > 140
      ? `${textContent.slice(0, 137).trimEnd()}...`
      : textContent;

    // Create and append the cue to view the full post for the compact view
    const openCue = document.createElement('span');
    openCue.className = 'post-preview-cue';
    openCue.textContent = 'View full post';

    // Append the preview elements to the summary and the summary, media content, text, actions, and comments to the details element
    summary.append(previewMedia, categoryBadge, previewTitle, previewByline, previewText, openCue);
    details.append(summary, mediaContent, text, actions, comments);
    card.appendChild(details);
  } else {
    card.append(title, categoryBadge, meta, mediaContent, text, actions, comments);
  }
  return card;
};

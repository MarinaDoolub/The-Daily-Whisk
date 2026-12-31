// Comments script 
// This script handles the rendering of comments and replies for posts, as well as the submission of new comments and replies.
const commentDateLabel = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
};

// Function to create a comment form for a post or a reply to a comment
const createCommentForm = (post, parentComment, section) => {
  const form = document.createElement('form');
  form.className = parentComment ? 'comment-form reply-form' : 'comment-form';

  // Create a textarea input for the comment or reply
  const input = document.createElement('textarea');
  input.rows = 2;
  input.maxLength = 1000;
  input.required = true;
  input.placeholder = parentComment ? 'Write a reply...' : 'Write a comment...';
  input.setAttribute('aria-label', input.placeholder);

  // Create a submit button for the form
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'social-action';
  submit.textContent = parentComment ? 'Reply' : 'Comment';

  // Create a message element to display feedback to the user
  const message = document.createElement('p');
  message.className = 'comment-message';
  message.setAttribute('aria-live', 'polite');
  form.append(input, submit, message);

  // Event listener for form submission to handle adding a new comment or reply
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    message.textContent = '';

    // Determine the appropriate endpoint for adding a comment or reply based on whether it's a parent comment or a reply
    const endpoint = parentComment
      ? `/M01085595/contents/${encodeURIComponent(post._id)}/comments/${encodeURIComponent(parentComment.id)}/replies`
      : `/M01085595/contents/${encodeURIComponent(post._id)}/comments`;

    // Send a POST request to the server to add the comment or reply
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: input.value })
      });
      const data = await response.json();

      // If the response is not OK, display an error message and return early
      if (!response.ok) {
        message.textContent = data.message || 'Could not add your comment.';
        return;
      }

      // Update the post's comments or the parent comment's replies with the new comment or reply
      if (parentComment) {
        const comment = post.comments.find((item) => item.id === parentComment.id);
        comment.replies = Array.isArray(comment.replies) ? comment.replies : [];
        comment.replies.push(data.reply);
      } else {
        post.comments.push(data.comment);
      }
      section.replaceWith(renderCommentSection(post));
      // Dispatch a custom event to notify that the comments have been updated
    } catch (error) {
      console.error('Comment request failed:', error);
      message.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      submit.disabled = false;
    }
  });

  return form;
};
// Function to render the comment section for a post, including existing comments and a form for adding new comments
const renderCommentSection = (post) => {
  post.comments = Array.isArray(post.comments) ? post.comments : [];
  const section = document.createElement('section');
  section.className = 'post-comment-section';

  // Create a heading for the comment section that displays the number of comments
  const heading = document.createElement('h5');
  heading.textContent = `Comments (${post.comments.length})`;
  section.appendChild(heading);

  // Create a container for the list of comments
  const list = document.createElement('div');
  list.className = 'comment-list';

  // If there are no comments, display a message indicating that there are no comments yet
  if (post.comments.length === 0) {
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'comment-empty';
    emptyMessage.textContent = 'No comments yet.';
    list.appendChild(emptyMessage);
  }
  // Iterate through each comment and create the necessary elements to display the comment and its replies
  post.comments.forEach((comment) => {
    const thread = document.createElement('article');
    thread.className = 'comment-thread';

    // Create elements for the comment's metadata (username and date) and the comment text
    const meta = document.createElement('p');
    meta.className = 'comment-meta';
    const username = document.createElement('strong');
    username.textContent = comment.username;
    const date = document.createElement('time');
    date.textContent = commentDateLabel(comment.createdAt);
    meta.append(username, date);

    // Create an element for the comment text
    const text = document.createElement('p');
    text.className = 'comment-text';
    text.textContent = comment.text;
    thread.append(meta, text);

    // Create a container for the replies to the comment and iterate through each reply to create the necessary elements to display the reply
    const replies = document.createElement('div');
    replies.className = 'comment-replies';
    (Array.isArray(comment.replies) ? comment.replies : []).forEach((reply) => {
      const replyCard = document.createElement('article');
      replyCard.className = 'comment-reply';

      // Create elements for the reply's metadata (username and date) and the reply text
      const replyMeta = document.createElement('p');
      replyMeta.className = 'comment-meta';
      const replyUsername = document.createElement('strong');
      replyUsername.textContent = reply.username;
      const replyDate = document.createElement('time');
      replyDate.textContent = commentDateLabel(reply.createdAt);
      replyMeta.append(replyUsername, replyDate);

      // Create an element for the reply text
      const replyText = document.createElement('p');
      replyText.className = 'comment-text';
      replyText.textContent = reply.text;
      replyCard.append(replyMeta, replyText);
      replies.appendChild(replyCard);
    });

    // Create a button to toggle the visibility of the reply form for the comment
    const replyButton = document.createElement('button');
    replyButton.type = 'button';
    replyButton.className = 'comment-reply-toggle';
    replyButton.textContent = 'Reply';
    replyButton.setAttribute('aria-expanded', 'false');
    const replyFormHost = document.createElement('div');
    replyButton.addEventListener('click', () => {
      const isOpen = replyFormHost.childElementCount > 0;
      replyFormHost.replaceChildren();
      if (!isOpen) {
        replyFormHost.appendChild(createCommentForm(post, comment, section));
      }
      replyButton.setAttribute('aria-expanded', String(!isOpen));
    });

    // Append the replies, reply button, and reply form host to the comment thread
    thread.append(replies, replyButton, replyFormHost);
    list.appendChild(thread);
  });

  // Append the list of comments and the comment form to the comment section
  section.append(list, createCommentForm(post, null, section));
  return section;
};

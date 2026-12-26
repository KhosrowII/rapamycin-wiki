// Only the Devvit moderator menu is routed here. Quiz answers stay in the client.
export async function handleMenu(method, url, { subredditName, submit }) {
  if (url !== '/internal/menu/create-quiz' || method !== 'POST') {
    return { status: 404, body: {} };
  }
  if (!subredditName) return { status: 400, body: { showToast: 'Missing community context.' } };
  try {
    const post = await submit({
      subredditName, runAs: 'APP', entry: 'default',
      title: 'What held up? Test your knowledge of longevity studies'
    });
    return { status: 200, body: { navigateTo: post } };
  } catch {
    return { status: 200, body: { showToast: 'Could not confirm posting. Check the community feed before retrying.' } };
  }
}

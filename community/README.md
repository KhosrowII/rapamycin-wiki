# What held up?

An educational Reddit post for communities discussing aging research. Eight short questions invite readers to check what a study actually measured, identify where its findings apply, and compare human and mouse evidence. Findings are specific to the experiments cited. This app offers no medical guidance, trial matching, treatment sales or personalized scores.

## Try the quiz

Run `npm ci` and `npm run build` in `community/` first. Open `dist/client/index.html` in a browser with `quiz.js` and `quiz.css` alongside it. It works offline. The full Reddit integration requires an authorized Devvit playtest.

- Choose an answer to see the result and a short explanation.
- Select **Evidence** before or after answering. Switch between **People** and **Mice** for the findings, limitations and PubMed IDs. **Back** returns to the question.
- Use **Next study** to continue. The last question opens **My result**. You can replay everything or retry just the questions you missed.
- To flag an error on Reddit, message the community moderators with the study name and PubMed ID. Omit personal medical information. Moderators should review that publication and forward confirmed corrections to the app maintainer.

## For moderators

Installing the app does not schedule posts. There are no settings to configure. Once an approved version has been installed, a moderator can use the community's three-dot menu and select **Create a What held up? quiz post**. This immediately publishes one interactive post under the app account in that community. All posts show the same bundled question set for that version, so check for an existing one first. Use Reddit's normal controls to remove a post. There are no automatic comments or direct messages.

Answers and progress stay in memory in the open post and disappear on reload. The quiz never submits scores, requests user profiles, contacts an external service or reads community posts. The only server action is creating the requested post through Reddit. Reddit's own platform and moderation functions remain separate.

## For the maintainer

Use Node 22 or later. Run these commands in this directory to reproduce the local build.

```sh
npm ci
npm test
npm run build
```

The copy of the research in `src/evidence.json` is bundled into the client. No refresh happens in readers' browsers. After editorial review, import a new evidence JSON file using the command below and rerun the tests and build. The importer checks structure and PubMed URL format. Human review of the source, study group, outcome and answer is still needed.

```sh
npm run import -- ../lifespan/data/evidence.json
```

The path can point to any file with the same array structure as `src/evidence.json`. Each record must have three distinct answers and a zero-based correct answer. After changing text, verify that all questions, explanations and source panels fit a 288 × 512 pixel post.

## Testing on Reddit

The supplied project is unregistered. The example slug `what-held-up` has not been reserved. No upload, authentication or live Reddit test was performed.

1. Follow [Reddit's app quickstart](https://developers.reddit.com/docs/quickstart) in your own development account. Use a separate folder for the starter project. Set `name` in this project's `devvit.json` to your registered app slug.
2. To test on Reddit, use a development community you moderate. The following example sends code to Reddit. Replace the community name and run it only when ready for a platform test.

   ```sh
   npx devvit@0.15.9 playtest r/YOUR_TEST_COMMUNITY
   ```

3. Check the quiz in Reddit on mobile and desktop. Test the [moderator menu](https://developers.reddit.com/docs/capabilities/client/menu-actions) in the development community, the return to the new post, and the no-retry behavior on a failed post. Each use of the menu attempts a real post.
4. Review the [Devvit Rules](https://developers.reddit.com/docs/devvit_rules) and [post configuration](https://developers.reddit.com/docs/capabilities/creating_custom_post). Complete Reddit's review and installation process before a public launch. Monitor reports and update or withdraw inaccurate content.

This project uses `@devvit/web` and esbuild. Dependency versions are pinned in `package-lock.json`. The server runs as a CommonJS bundle. No external fetch domains are requested.

# Friends redesign setup

1. Run `npx expo install expo-contacts` from the project root. This resolves the installed Expo SDK version and updates package.json and package-lock.json. Commit both before merging.
2. In the Supabase SQL Editor, run the contents of `supabase/friends-directory.sql` once in your development project.
3. Run `npx tsc --noEmit`, `npx expo-doctor`, and `npx expo start -c`. A custom native build must be rebuilt to include the contacts module.
4. Sign in. Verify manual entry, edit, search, group creation, membership changes, group deletion and friend deletion. Restart and verify persistence.
5. On a phone, grant contacts access, select individual contacts and import; check that re-import does not duplicate them. Deny permission and verify manual entry remains available.
6. Test equal and itemized splits with a newly added friend as payer and as eater. Test a payer who did not eat.
7. Verify balances and saved receipt history, including old participant IDs. Sign in as another account and verify that directories are isolated by RLS.
8. Test two different accounts against the SQL table using authenticated clients, not the privileged SQL editor.

Notes: existing sample friends Anna and Bob are retained on first load to preserve historical IDs; remove them if not needed. New groups start empty. Imported contact names and device contact identifiers are stored only for selected contacts. Directory updates use whole-document upserts, so concurrent edits on multiple devices can overwrite each other. This branch has not been tested on a physical phone.

# The rounds of the browser know this one try: the old name, and the word "update".
set -e
cp .github/update-try/android-update.mjs browser/test/
sed -i 's/(parents|ways|web)/(parents|ways|web|update)/' browser/test/android.mjs
sed -i "s/^export const NAME = .*/export const NAME = 'Arcade Shelf';/" browser/test/sites.mjs
grep -c 'web|update' browser/test/android.mjs; grep -n '^export const NAME' browser/test/sites.mjs; node --check browser/test/android-update.mjs

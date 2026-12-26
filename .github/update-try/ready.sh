# The rounds of the browser know this one try: the old name, and the word "update".
set -e
cp .github/update-try/android-*.mjs browser/test/
sed -i 's/(parents|ways|web)/(parents|ways|web|update|silent)/' browser/test/android.mjs
[ "$1" != update ] || sed -i "s/^export const NAME = .*/export const NAME = 'Arcade Shelf';/" browser/test/sites.mjs
grep -c 'web|update' browser/test/android.mjs; grep -n '^export const NAME' browser/test/sites.mjs; node --check browser/test/android-$1.mjs

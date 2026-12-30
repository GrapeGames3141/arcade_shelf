// Stands in for chrome_elf.dll (all calls are forwarded to the renamed original). Hides "--headless" from the graphics process,
// because that switch turns off the guard that kills a graphics process which stops answering. Notes each start in gpu-starts.log.
#include <windows.h>
#include <wchar.h>
BOOL WINAPI DllMain(HINSTANCE h, DWORD why, LPVOID r) {
  if (why != DLL_PROCESS_ATTACH) return TRUE;
  LPWSTR c = GetCommandLineW(), p; DWORD n; if (!wcsstr(c, L"--type=gpu-process")) return TRUE;
  while ((p = wcsstr(c, L" --headless"))) for (*p++ = L' '; *p && *p != L' '; p++) *p = L' ';
  HANDLE f = CreateFileA(OUT "\\gpu-starts.log", FILE_APPEND_DATA, 3, 0, OPEN_ALWAYS, 0, 0); if (f != INVALID_HANDLE_VALUE) { WriteFile(f, "start\n", 6, &n, 0); CloseHandle(f); }
  return TRUE; }

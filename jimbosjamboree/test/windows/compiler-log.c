// Stands in for D3DCompiler_47.dll: hands every call to Microsoft's DLL (renamed d3dc_real.dll) and logs time, thread and size to fxc.log.
// Sources that do not build are kept as fail0.hlsl, fail1.hlsl, ...
#include <windows.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
typedef struct { struct { HRESULT (WINAPI *q)(void *, void *, void **); ULONG (WINAPI *a)(void *); ULONG (WINAPI *r)(void *); void *(WINAPI *ptr)(void *); SIZE_T (WINAPI *len)(void *); } *v; } Blob;
static HMODULE R;
static HMODULE real(void) { if (!R) R = LoadLibraryA("d3dc_real.dll"); return R; }
typedef HRESULT (WINAPI *Compile)(LPCVOID, SIZE_T, LPCSTR, const void *, void *, LPCSTR, LPCSTR, UINT, UINT, Blob **, Blob **);
typedef HRESULT (WINAPI *Disasm)(LPCVOID, SIZE_T, UINT, LPCSTR, Blob **);
__declspec(dllexport) HRESULT WINAPI D3DDisassemble(LPCVOID a, SIZE_T b, UINT c, LPCSTR d, Blob **e) { return ((Disasm)GetProcAddress(real(), "D3DDisassemble"))(a, b, c, d, e); }
__declspec(dllexport) HRESULT WINAPI D3DCompile(LPCVOID s, SIZE_T n, LPCSTR nm, const void *df, void *inc, LPCSTR en, LPCSTR tg, UINT f1, UINT f2, Blob **o, Blob **er) {
  static int nf; LARGE_INTEGER a, b, f; FILETIME ft; int ins = -1, ifs = 0, loops = 0; Blob *t = 0; FILE *q;
  QueryPerformanceCounter(&a); HRESULT h = ((Compile)GetProcAddress(real(), "D3DCompile"))(s, n, nm, df, inc, en, tg, f1, f2, o, er); QueryPerformanceCounter(&b); QueryPerformanceFrequency(&f); GetSystemTimeAsFileTime(&ft);
  double now = (((ULONGLONG)ft.dwHighDateTime << 32) + ft.dwLowDateTime) / 1e7 - 11644473600.0;
  if (SUCCEEDED(h) && o && *o && SUCCEEDED(D3DDisassemble((*o)->v->ptr(*o), (*o)->v->len(*o), 0, 0, &t)) && t) {
    char *x = t->v->ptr(t), *p = strstr(x, "Approximately "); if (p) ins = atoi(p + 14);
    for (p = x; (p = strstr(p, "\n")); p++) { char *w = p + 1; while (*w == ' ') w++; if (!strncmp(w, "if_", 3)) ifs++; if (!strncmp(w, "loop", 4)) loops++; }
    t->v->r(t); }
  if (FAILED(h) && nf < 6) { char fn[300]; sprintf(fn, "%s\\fail%d.hlsl", OUT, nf++); if ((q = fopen(fn, "wb"))) { if (er && *er) { fwrite((*er)->v->ptr(*er), 1, (*er)->v->len(*er), q); fputs("\n\n", q); } fwrite(s, 1, n, q); fclose(q); } }
  if ((q = fopen(OUT "\\fxc.log", "ab"))) { fprintf(q, "%s %.2f s, at %.2f, thread %lx, %d instructions, %d branches, %d loops, source %d, %s\n", tg, (double)(b.QuadPart - a.QuadPart) / f.QuadPart, now, (unsigned long)GetCurrentThreadId(), ins, ifs, loops, (int)n, SUCCEEDED(h) ? "ok" : "FAILED"); fclose(q); }
  return h; }
BOOL WINAPI DllMain(HINSTANCE h, DWORD why, LPVOID r) { return TRUE; }

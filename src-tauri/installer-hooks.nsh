; Start the app hidden right after install so the tray icon and the Explorer quick preview work immediately.
!macro NSIS_HOOK_POSTINSTALL
  Exec '"$INSTDIR\miribogi.exe" --hidden'
!macroend

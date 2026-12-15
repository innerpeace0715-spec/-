; 설치가 끝나면 창 없이 바로 실행해 둔다(트레이에 떠서 탐색기 스페이스 미리보기가 곧바로 된다).
!macro NSIS_HOOK_POSTINSTALL
  Exec '"$INSTDIR\miribogi.exe" --hidden'
!macroend

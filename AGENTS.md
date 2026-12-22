# AGENTS.md — CardMint Studio Lessons

- 정적 HTML 후처리(`scripts/postbuild-pages.mjs`)의 정규식 치환은 멀티라인 속성(`\s+`)을 허용하고 치환 실패 시 빌드를 중단하는 어서션을 두며, 서브경로 에셋(`./favicon.svg` → `../favicon.svg`)과 OG 절대 URL을 함께 검증한다.
- 티어·모드 종속 상태(`showWatermark`, `exportScale`, `carouselSlides`, `templateId`)는 URL 해시 복원·모드 전환·스토리지 로드 시 현재 권한과 모드에 맞게 정규화하고, `localStorage`의 로컬 서명 라이선스(`ecdsa-local`)는 마운트 시 WebCrypto 서명을 비동기로 재검증한다. `VITE_LICENSE_VERIFY_URL` 미설정 시 `remote-api` 저장 레코드를 거부하고 이미지 paste 등 보조 모드 전환 경로에도 `alignTemplateWithMode`를 적용한다.
- Canvas 2D 줄바꿈(`wrapTextLines`) 말줄임표(`…`)는 실제 잔여 텍스트 초과 시에만 부착하고, 세로형(iPhone) 목업은 Dynamic Island 안전 여백과 전용 세로 레이아웃/종횡비 유지로 왜곡을 방지한다.
- Canvas 카드 스타일(인용 카드 `glass-dark` 등)은 라이트/다크 배경 테마와 임의 조합될 수 있으므로 표면색과 본문·작성자 텍스트 색상을 `bg.type === 'light'` 기준으로 함께 분기해 저대비를 차단한다.

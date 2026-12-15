import { execSync } from 'child_process';

console.log('🔍 [1/2] 원격 main 브랜치 최신 정보 확인 중 (git fetch)...');
try {
  execSync('git fetch origin main --quiet', { stdio: 'inherit' });
} catch (e) {
  console.warn('⚠️ 원격 저장소(origin/main) 정보를 가져오지 못했습니다. 로컬 기준 검사를 진행합니다.');
}

console.log('🔍 [2/2] main 브랜치와의 자동 병합 충돌 여부 검사 중...');
try {
  const output = execSync('git merge-tree --write-tree HEAD origin/main', { encoding: 'utf-8' });
  console.log('\n🎉 [충돌 없음!] main 브랜치와 충돌 없이 깔끔하게 병합됩니다. 안심하고 PR을 올리셔도 됩니다! ✅');
} catch (error) {
  console.log('\n⚠️ [충돌 감지!] main 브랜치와 충돌이 예상되는 파일 목록:');
  const stdout = error.stdout || '';
  const conflictLines = stdout.split('\n').filter((l) => l.includes('CONFLICT'));
  if (conflictLines.length > 0) {
    conflictLines.forEach((line) => {
      console.log('  ❌ ' + line.trim());
    });
  } else {
    console.log(stdout.trim());
  }
  console.log('\n💡 해결 팁: PR을 생성하기 전 또는 merge 전에 충돌 파일들을 확인하고 조율해 주세요.\n');
}

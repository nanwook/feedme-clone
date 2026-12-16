# 가입 트리거 함수 handle_new_user()를 로그인하지 않은 요청도 API로 호출할 수 있다

**Symptom**: `public.handle_new_user()`는 `SECURITY DEFINER` 함수인데 `anon`과 `authenticated` 역할이 `/rest/v1/rpc/handle_new_user`로 실행할 수 있다. 트리거 전용 함수가 공개 API로 노출되어 있다.

**Observed evidence**: 2026-12-16에 운영 프로젝트(feedme-clone)에서 `supabase db advisors --remote`를 실행했을 때 `anon_security_definer_function_executable`과 `authenticated_security_definer_function_executable` 경고가 `public.handle_new_user()`에 대해 나왔다. 같은 실행에서 `auth_leaked_password_protection`(유출된 비밀번호 보호 꺼짐) 경고도 나왔다. `saved_articles` 마이그레이션에서는 어떤 경고도 나오지 않았다.

**Suspected cause**: `20261216071828_create_profiles.sql`이 함수를 `public` 스키마에 만들고, Postgres가 새 함수에 기본으로 주는 `PUBLIC` 실행 권한을 회수하지 않았다(추정).

**What was tried**: 저장한 글 작업의 범위 밖이라 고치지 않았다. 새 마이그레이션도 `saved_articles`에만 적용했다.

**Proposed next step**: 새 마이그레이션에서 `revoke execute on function public.handle_new_user() from public, anon, authenticated;`를 실행하고, 가입 시 profiles 행이 계속 만들어지는지(트리거는 함수 소유자 권한으로 실행됨) 확인한 뒤 `supabase db advisors --remote`로 두 경고가 사라졌는지 본다. 유출 비밀번호 보호는 대시보드의 Auth 설정이라 사용자가 켤지 정한다.

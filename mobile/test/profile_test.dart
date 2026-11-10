import 'package:flutter_test/flutter_test.dart';
import 'package:computer_learning_platform/data/profile_repository.dart';

// Mirrors the cases tested against PostgreSQL for migration 0006 (supabase/tests/0006_username.sh).
void main() {
  test('username format matches the database check constraint', () {
    for (final ok in ['mohammed_01', 'mo.ali', 'abc', 'a_b.c9']) {
      expect(ProfileRepository.isValidFormat(ok), isTrue, reason: ok);
    }
    for (final bad in ['ab', '1abc', 'a..b', 'abc.', 'محمد', 'has space', 'UPPER', 'x' * 21, '']) {
      expect(ProfileRepository.isValidFormat(bad), isFalse, reason: bad);
    }
  });
  test('normalize trims and lower-cases', () => expect(ProfileRepository.normalize('  Mohammed_01 '), 'mohammed_01'));
  test('taken message is exactly the required text', () {
    expect(ProfileRepository.message(ProfileError.taken), 'اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر.');
  });
}

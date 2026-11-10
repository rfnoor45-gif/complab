import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:computer_learning_platform/data/avatar_photo_service.dart';

/// The picture type is decided from its bytes, not its name (Android returns extension-less names for content:// URIs).
void main() {
  Uint8List b(List<int> head) => Uint8List.fromList([...head, ...List.filled(16, 0)]);
  test('recognises JPEG / PNG / WebP / GIF / BMP by signature', () {
    expect(AvatarPhotoService.sniffImage(b([0xFF, 0xD8, 0xFF, 0xE0])), isTrue);
    expect(AvatarPhotoService.sniffImage(b([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])), isTrue);
    expect(AvatarPhotoService.sniffImage(Uint8List.fromList([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0])), isTrue);
    expect(AvatarPhotoService.sniffImage(b([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])), isTrue);
    expect(AvatarPhotoService.sniffImage(b([0x42, 0x4D])), isTrue);
  });
  test('rejects non-images and too-short input', () {
    expect(AvatarPhotoService.sniffImage(Uint8List.fromList('%PDF-1.4 hello world'.codeUnits)), isFalse);
    expect(AvatarPhotoService.sniffImage(Uint8List.fromList([1, 2, 3])), isFalse);
    expect(AvatarPhotoService.sniffImage(Uint8List(0)), isFalse);
  });
}

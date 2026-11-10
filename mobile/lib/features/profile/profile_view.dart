import 'dart:typed_data';
import '../../data/avatar_photo_service.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/app_state.dart';
import '../../core/theme.dart';
import '../../data/developer_repository.dart';
import '../../data/profile_repository.dart';
import '../../data/progress_store.dart';
import '../widgets/cyber.dart';

const kAvatars = <String, (IconData, Color)>{
  'a1': (Icons.memory, Color(0xFF22D3EE)),
  'a2': (Icons.developer_board, Color(0xFF60A5FA)),
  'a3': (Icons.settings_input_component, Color(0xFFA78BFA)),
  'a4': (Icons.hub, Color(0xFF34D399)),
  'a5': (Icons.layers, Color(0xFFF472B6)),
  'a6': (Icons.public, Color(0xFFFBBF24)),
  'a7': (Icons.settings, Color(0xFFFB923C)),
  'a8': (Icons.track_changes, Color(0xFFF87171)),
};

class AvatarView extends StatelessWidget {
  const AvatarView({super.key, required this.avatarKey, required this.name, this.size = 56, this.previewBytes});
  final String? avatarKey;
  final String name;
  final double size;
  /// A photo the student just picked and has not saved yet (preview before saving).
  final Uint8List? previewBytes;
  @override
  Widget build(BuildContext context) {
    final photoKey = avatarKey != null && avatarKey!.startsWith('photo:') ? avatarKey! : null;
    if (previewBytes != null) return _photo(MemoryImage(previewBytes!));
    if (photoKey != null) {
      return FutureBuilder<Uint8List?>(
        future: AvatarPhotoService.instance.bytesFor(photoKey),
        builder: (_, snap) => snap.data != null ? _photo(MemoryImage(snap.data!)) : _basic(null), // offline + not cached -> initials
      );
    }
    return _basic(avatarKey == null ? null : kAvatars[avatarKey]);
  }

  Widget _photo(ImageProvider img) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Cyber.cyan.withOpacity(.7), width: 1.5), image: DecorationImage(image: img, fit: BoxFit.cover)),
  );

  Widget _basic((IconData, Color)? a) {
    final c = a?.$2 ?? Cyber.cyan;
    final words = name.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    final ini = words.isEmpty ? '؟' : words.take(2).map((w) => w.characters.first).join();
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(shape: BoxShape.circle, color: c.withOpacity(.14), border: Border.all(color: c.withOpacity(.6), width: 1.5), boxShadow: [BoxShadow(color: c.withOpacity(.25), blurRadius: 12)]),
      child: a != null ? Icon(a.$1, color: c, size: size * .5) : Text(ini, style: TextStyle(color: c, fontWeight: FontWeight.w700, fontSize: size * .36)),
    );
  }
}

/// "ملفي": student card at the top, then eight expandable sections (one open at a time), each with an icon.
class ProfileView extends StatefulWidget {
  const ProfileView({super.key, this.stageName = '', this.onChangeStage, required this.onOpenAccount});
  /// Kept only so existing callers compile: the profile no longer shows or changes the stage (it stays saved in profiles.grade_id).
  final String stageName;
  final VoidCallback? onChangeStage;
  final VoidCallback onOpenAccount;
  @override
  State<ProfileView> createState() => _ProfileViewState();
}

class _ProfileViewState extends State<ProfileView> {
  static const _titles = <(String, IconData)>[
    ('التقدم الدراسي', Icons.track_changes),
    ('التحديات والإنجازات', Icons.emoji_events_outlined),
    ('الإعدادات', Icons.settings_outlined),
    ('حول التطبيق', Icons.info_outline),
    ('معلومات المطور', Icons.code),
  ];
  int? open;
  StudentProfile? profile = ProfileRepository.instance.cached;
  late final Future<DeveloperInfo> dev = DeveloperInfo.load();

  final name = TextEditingController();
  final user = TextEditingController();
  String? avatar;
  Uint8List? pendingPhoto; // picked but not saved yet
  bool deletePhoto = false; // delete requested, applied on save
  String? photoStatus;
  Color photoStatusColor = Cyber.muted;
  String? status; // text under the username field
  Color statusColor = Cyber.muted;
  bool busy = false;
  Timer? _debounce;
  int _token = 0;

  @override
  void initState() {
    super.initState();
    ProfileRepository.instance.load().then((p) {
      if (!mounted) return;
      _ss(() => profile = p);
      _fill();
    });
    _fill();
  }

  void _fill() {
    name.text = profile?.fullName ?? name.text;
    user.text = profile?.username ?? user.text;
    avatar = profile?.avatarKey ?? avatar;
  }

  @override
  void dispose() {
    _debounce?.cancel();
    name.dispose();
    user.dispose();
    super.dispose();
  }

  StateSetter? _sheetSet;
  /// setState for the parent AND the open edit sheet (a modal route does not rebuild with its parent).
  void _ss(VoidCallback f) {
    if (!mounted) return;
    setState(f);
    try { _sheetSet?.call(() {}); } catch (_) {}
  }

  /// Edit UI opened by the small edit button next to the name: full name, username, upload / change / delete photo, save.
  Future<void> _openEdit() async {
    _fill();
    pendingPhoto = null; deletePhoto = false; photoStatus = null; status = null;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Cyber.panel,
      builder: (ctx) => StatefulBuilder(builder: (ctx, setSheet) {
        _sheetSet = setSheet;
        return Padding(
          padding: EdgeInsets.fromLTRB(16, 0, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
          child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Padding(padding: EdgeInsets.only(bottom: 10), child: Text('تعديل الملف الشخصي', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
            _profileForm(),
          ])),
        );
      }),
    );
    _sheetSet = null;
    // closed without saving: drop the draft
    if (mounted) { pendingPhoto = null; deletePhoto = false; photoStatus = null; status = null; _fill(); setState(() {}); }
  }

  void _setStatus(String? t, Color c) => _ss(() { status = t; statusColor = c; });

  void _onUserChanged(String raw) {
    _debounce?.cancel();
    final u = ProfileRepository.normalize(raw);
    final token = ++_token;
    if (u.isEmpty) return _setStatus(null, Cyber.muted);
    if (u == profile?.username) return _setStatus('اسمك الحالي', Cyber.ok);
    if (!ProfileRepository.isValidFormat(u)) return _setStatus(ProfileRepository.message(ProfileError.invalidUsername), Cyber.bad);
    _setStatus('جارٍ التحقق من التوفّر…', Cyber.muted);
    _debounce = Timer(const Duration(milliseconds: 350), () async {
      final r = await ProfileRepository.instance.checkUsername(u);
      if (!mounted || token != _token) return;
      _setStatus(r.ok ? 'متاح ✓' : ProfileRepository.message(r.error!), r.ok ? Cyber.ok : Cyber.bad);
    });
  }

  bool get _hasPhoto => !deletePhoto && (pendingPhoto != null || (profile?.avatarKey?.startsWith('photo:') ?? false));

  Future<void> _pickPhoto() async {
    final r = await AvatarPhotoService.instance.pick();
    if (!mounted || r == null) return;
    if (!r.ok) return _ss(() { photoStatus = photoErrorMessage(r.error!); photoStatusColor = Cyber.bad; });
    _ss(() { pendingPhoto = r.value; deletePhoto = false; avatar = null; photoStatus = 'هذه معاينة صورتك. اضغط «حفظ» لاعتمادها.'; photoStatusColor = Cyber.ok; });
  }

  void _removePhoto() => _ss(() { pendingPhoto = null; deletePhoto = true; photoStatus = 'ستُحذف الصورة عند الضغط على «حفظ».'; photoStatusColor = Cyber.muted; });

  Future<void> _save() async {
    _ss(() => busy = true);
    _token++;
    _setStatus('جارٍ الحفظ…', Cyber.muted);
    // a built-in avatar chosen while a photo exists replaces the photo
    final hadPhoto = profile?.avatarKey?.startsWith('photo:') ?? false;
    final r = await ProfileRepository.instance.save(fullName: name.text, username: user.text, avatarKey: avatar);
    if (!mounted) return;
    if (!r.ok) {
      _ss(() => busy = false);
      return _setStatus(ProfileRepository.message(r.error!), Cyber.bad); // taken -> exactly "اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر."
    }
    profile = r.profile;
    String? photoMsg;
    if (pendingPhoto != null) {
      final pr = await AvatarPhotoService.instance.save(pendingPhoto!);
      if (pr.ok) { pendingPhoto = null; await ProfileRepository.instance.load(); profile = ProfileRepository.instance.cached; } else { photoMsg = photoErrorMessage(pr.error!); }
    } else if (deletePhoto || (avatar != null && hadPhoto)) {
      final pr = await AvatarPhotoService.instance.delete(fallbackKey: avatar);
      if (pr.ok) { deletePhoto = false; await ProfileRepository.instance.load(); profile = ProfileRepository.instance.cached; } else { photoMsg = photoErrorMessage(pr.error!); }
    }
    if (!mounted) return;
    _ss(() {
      busy = false;
      if (photoMsg != null) { photoStatus = photoMsg; photoStatusColor = Cyber.bad; } else { photoStatus = null; }
    });
    if (photoMsg == null && _sheetSet != null && mounted) { Navigator.of(context).pop(); ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('تم حفظ ملفك الشخصي'))); return; }
    _setStatus(photoMsg == null ? 'تم حفظ ملفك الشخصي ✓' : 'حُفظ الاسم واسم المستخدم، لكن الصورة لم تُحفظ (انظر أسفل الصورة).', photoMsg == null ? Cyber.ok : Cyber.warn);
  }

  @override
  Widget build(BuildContext context) {
    final p = ProgressStore.instance;
    return ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
      const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: Text('ملفّي', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800))),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: Cyber.panel, borderRadius: BorderRadius.circular(20), border: Border.all(color: Cyber.line2)),
        child: Row(children: [
          AvatarView(avatarKey: profile?.avatarKey, name: profile?.fullName ?? '', size: 64),
          const SizedBox(width: 14),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Flexible(child: Text((profile?.fullName.isNotEmpty ?? false) ? profile!.fullName : 'طالب جديد', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800))),
              const SizedBox(width: 4),
              IconButton(key: const Key('edit_profile'), tooltip: 'تعديل الملف الشخصي', visualDensity: VisualDensity.compact, constraints: const BoxConstraints.tightFor(width: 32, height: 32), padding: EdgeInsets.zero, iconSize: 18, color: Cyber.cyan, onPressed: _openEdit, icon: const Icon(Icons.edit_outlined)),
            ]),
            if (profile?.username != null) Text('@${profile!.username}', textDirection: TextDirection.ltr, style: const TextStyle(color: Cyber.cyan, fontFamily: 'monospace')),
            Text('المستوى ${p.level} · ${p.rank} · ${p.xp} XP', style: const TextStyle(fontSize: 12, color: Cyber.muted)),
          ])),
        ]),
      ),
      const SizedBox(height: 12),
      for (var i = 0; i < _titles.length; i++) _section(i),
    ]);
  }

  Widget _section(int i) {
    final isOpen = open == i;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(color: Cyber.panel, borderRadius: BorderRadius.circular(16), border: Border.all(color: isOpen ? Cyber.cyan : Cyber.line)),
      child: Column(children: [
        InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () => _ss(() => open = isOpen ? null : i),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(children: [
              Container(width: 34, height: 34, decoration: BoxDecoration(color: Cyber.cyan.withOpacity(.14), borderRadius: BorderRadius.circular(10)), child: Icon(_titles[i].$2, color: Cyber.cyan, size: 20)),
              const SizedBox(width: 12),
              Expanded(child: Text(_titles[i].$1, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15))),
              AnimatedRotation(turns: isOpen ? .5 : 0, duration: const Duration(milliseconds: 200), child: Icon(Icons.expand_more, color: isOpen ? Cyber.cyan : Cyber.muted)),
            ]),
          ),
        ),
        AnimatedSize(
          duration: const Duration(milliseconds: 200),
          alignment: Alignment.topCenter,
          child: isOpen ? Padding(padding: const EdgeInsets.fromLTRB(14, 0, 14, 14), child: _body(i)) : const SizedBox(width: double.infinity),
        ),
      ]),
    );
  }

  Widget _body(int i) => switch (i) {
    0 => _progress(),
    1 => _achievements(),
    2 => _settings(),
    3 => _about(),
    _ => _developer(),
  };

  Widget _profileForm() {
    final signed = ProfileRepository.instance.signedIn;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (!signed)
        Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(color: Cyber.warn.withOpacity(.12), borderRadius: BorderRadius.circular(12)),
          child: Row(children: [
            Expanded(child: Text(AppState.supabaseConfigured ? 'اسم المستخدم الفريد مرتبط بحسابك. سجّل الدخول لحفظه.' : 'الخادم غير مضبوط في هذه النسخة، لذا لا يمكن حفظ اسم مستخدم فريد.', style: const TextStyle(fontSize: 12.5))),
            if (AppState.supabaseConfigured) TextButton(onPressed: widget.onOpenAccount, child: const Text('تسجيل الدخول')),
          ]),
        ),
      TextField(controller: name, maxLength: 60, decoration: const InputDecoration(labelText: 'الاسم الكامل', counterText: '')),
      const SizedBox(height: 10),
      TextField(
        controller: user,
        maxLength: 20,
        textDirection: TextDirection.ltr,
        autocorrect: false,
        enableSuggestions: false,
        onChanged: _onUserChanged,
        decoration: const InputDecoration(labelText: 'اسم المستخدم (فريد)', hintText: 'abc_123', counterText: ''),
      ),
      SizedBox(height: 22, child: Text(status ?? '', style: TextStyle(fontSize: 12.5, color: statusColor))),
      const Text('الصورة الشخصية (اختيارية)', style: TextStyle(fontSize: 12.5, color: Cyber.muted)),
      const SizedBox(height: 6),
      _photoPicker(),
      if (photoStatus != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(photoStatus!, style: TextStyle(fontSize: 12.5, color: photoStatusColor))),
      const SizedBox(height: 10),
      const Text('أو اختر صورة رمزية', style: TextStyle(fontSize: 12.5, color: Cyber.muted)),
      const SizedBox(height: 6),
      Wrap(spacing: 8, runSpacing: 8, children: [
        _avatarPick(null),
        for (final k in kAvatars.keys) _avatarPick(k),
      ]),
      const SizedBox(height: 12),
      SizedBox(width: double.infinity, child: FilledButton(onPressed: busy ? null : _save, child: const Text('حفظ'))),
      const SizedBox(height: 6),
      const Text('اسم المستخدم فريد على مستوى التطبيق ويمكن تغييره لاحقاً؛ تقدّمك وإنجازاتك لا تتأثّر.', style: TextStyle(fontSize: 12, color: Cyber.muted)),
    ]);
  }

  /// The photo: the student's image (or initials) in a circle with a small (+) badge. Touching either opens the gallery; a pencil replaces the
  /// (+) once a photo exists. The preview shows immediately and nothing is uploaded until «حفظ».
  Widget _photoPicker() => Row(children: [
    Semantics(
      button: true,
      label: _hasPhoto ? 'تغيير الصورة الشخصية' : 'إضافة صورة شخصية',
      child: GestureDetector(
        onTap: busy ? null : _pickPhoto,
        child: SizedBox(width: 100, height: 100, child: Stack(clipBehavior: Clip.none, children: [
          Positioned.fill(child: Center(child: AvatarView(avatarKey: deletePhoto ? avatar : (avatar ?? profile?.avatarKey), name: name.text, size: 92, previewBytes: pendingPhoto))),
          PositionedDirectional(
            end: 0, bottom: 2,
            child: Container(
              width: 34, height: 34,
              decoration: BoxDecoration(shape: BoxShape.circle, color: Cyber.cyan, border: Border.all(color: Cyber.bg, width: 3), boxShadow: [BoxShadow(color: Cyber.cyan.withOpacity(.5), blurRadius: 10)]),
              child: Icon(_hasPhoto ? Icons.edit : Icons.add, size: 20, color: Colors.black),
            ),
          ),
        ])),
      ),
    ),
    const SizedBox(width: 14),
    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(_hasPhoto ? 'المس الصورة لتغييرها' : 'المس الدائرة لإضافة صورتك', style: const TextStyle(fontSize: 13)),
      const Text('JPG أو PNG أو WebP حتى 10 ميغابايت. تُقصّ إلى مربع تلقائياً.', style: TextStyle(fontSize: 11.5, color: Cyber.muted)),
      if (_hasPhoto) TextButton.icon(style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(0, 36), alignment: AlignmentDirectional.centerStart), onPressed: busy ? null : _removePhoto, icon: const Icon(Icons.delete_outline, size: 18), label: const Text('حذف الصورة')),
    ])),
  ]);

  Widget _avatarPick(String? k) => InkWell(
    customBorder: const CircleBorder(),
    onTap: () => _ss(() { avatar = k; pendingPhoto = null; deletePhoto = false; photoStatus = null; }),
    child: Container(padding: const EdgeInsets.all(2), decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: avatar == k ? Cyber.cyan : Colors.transparent, width: 2)), child: AvatarView(avatarKey: k, name: name.text, size: 40)),
  );

  Widget _progress() {
    final p = ProgressStore.instance;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        ProgressRing(progress: p.levelProgress, size: 64, stroke: 5, child: Text('${p.level}', style: const TextStyle(fontSize: 20, fontFamily: 'monospace', fontWeight: FontWeight.w700))),
        const SizedBox(width: 14),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(p.rank, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          Text('${p.xpIntoLevel} / ${ProgressStore.xpPerLevel} للمستوى التالي', style: const TextStyle(fontSize: 12, color: Cyber.muted)),
        ])),
      ]),
      const SizedBox(height: 10),
      Text('${p.xp} XP · ${p.lessonsCompleted} دروس مكتملة · ${p.questionsCorrect}/${p.questionsAnswered} إجابات صحيحة'),
    ]);
  }

  Widget _achievements() {
    final p = ProgressStore.instance;
    final ach = <(String, String, bool)>[
      ('قارئ مثابر', 'أنهيت خمسة دروس', p.lessonsCompleted >= 5),
      ('متفوّق', 'عشرون إجابة صحيحة', p.questionsCorrect >= 20),
      ('مهندس', 'بلغت 500 نقطة خبرة', p.xp >= 500),
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final a in ach)
        ListTile(
          contentPadding: EdgeInsets.zero,
          dense: true,
          leading: Icon(a.$3 ? Icons.emoji_events : Icons.lock_outline, color: a.$3 ? Cyber.cyan : Cyber.muted),
          title: Text(a.$1, style: TextStyle(color: a.$3 ? Cyber.fg : Cyber.muted, fontWeight: FontWeight.w700)),
          subtitle: Text(a.$2),
        ),
      const SizedBox(height: 6),
      const Text('نظام التحديات من الكتب (اختيار، ترتيب، مطابقة، تحديد قطعة في المجسّم، XP ومؤقّت) مُنفَّذ حالياً في نسخة الويب فقط ولم يُنقل بعد إلى تطبيق الهاتف.', style: TextStyle(fontSize: 12, color: Cyber.muted)),
    ]);
  }

  Widget _settings() => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    if (AppState.supabaseConfigured) ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.account_circle_outlined), title: const Text('الحساب والمزامنة'), trailing: const Icon(Icons.chevron_left), onTap: widget.onOpenAccount),
    const Text('تُحفظ إعدادات التطبيق على هذا الجهاز.', style: TextStyle(fontSize: 12.5, color: Cyber.muted)),
  ]);

  Widget _about() => FutureBuilder<DeveloperInfo>(
    future: dev,
    builder: (c, s) {
      final d = s.data;
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('مختبر الحاسوب', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        const Text('الإصدار 0.3.0', style: TextStyle(fontSize: 12, color: Cyber.muted)),
        const SizedBox(height: 8),
        const Text('تطبيق تعليمي لطلبة التعليم المهني (الحاسوب وتقنية المعلومات): دروس من الكتب الرسمية، مجسّمات ومحاكاة، ومساعدان منفصلان — مساعد دراسي من الكتب فقط، ومساعد تقني للمختبر.'),
        if (d != null) ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: Cyber.cyan.withOpacity(.06), borderRadius: BorderRadius.circular(12), border: Border.all(color: Cyber.line)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(d.credit, style: const TextStyle(color: Cyber.cyan, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text(d.ownership, style: const TextStyle(fontSize: 12.5, color: Cyber.muted)),
            ]),
          ),
        ],
      ]);
    },
  );

  /// generic icons per platform (not the brands' logos); an unknown id gets a link icon
  static IconData _devIcon(String id) => switch (id) {
        'instagram' => Icons.photo_camera_outlined,
        'facebook' => Icons.people_alt_outlined,
        'telegram' => Icons.send_outlined,
        'youtube' => Icons.smart_display_outlined,
        'email' => Icons.mail_outline,
        'whatsapp' => Icons.chat_outlined,
        'website' => Icons.public,
        _ => Icons.link,
      };

  Future<void> _openLink(BuildContext c, DevLink l) async {
    final ok = await launchUrl(Uri.parse(l.url!), mode: LaunchMode.externalApplication).catchError((_) => false);
    if (!ok && c.mounted) ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text('تعذّر فتح حساب ${l.label}. الرابط: ${l.url}')));
  }

  Widget _developer() => FutureBuilder<DeveloperInfo>(
    future: dev,
    builder: (c, s) {
      final d = s.data;
      if (d == null) return const Padding(padding: EdgeInsets.all(8), child: LinearProgressIndicator());
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          AvatarView(avatarKey: null, name: d.name, size: 60), // d.photo (asset path) can replace this when a real photo is added to developer.json
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(d.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
            Text(d.title, style: const TextStyle(fontSize: 12.5, color: Cyber.muted)),
          ])),
        ]),
        if (d.bio.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(d.bio)),
        const SizedBox(height: 8),
        // only real accounts (edit them in assets/content/developer.json); each opens the account in its own app or the browser
        for (final l in d.links.where((x) => x.isReal))
          Padding(padding: const EdgeInsets.only(bottom: 8), child: Material(
            color: Colors.transparent,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: const BorderSide(color: Cyber.line2)),
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: () => _openLink(c, l),
              child: Semantics(button: true, label: 'فتح حساب ${l.label}', child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                child: Row(children: [
                  Container(width: 38, height: 38, decoration: BoxDecoration(color: Cyber.cyan.withOpacity(.14), borderRadius: BorderRadius.circular(11)), child: Icon(_devIcon(l.id), color: Cyber.cyan, size: 22)),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(l.label, style: const TextStyle(fontWeight: FontWeight.w700)),
                    if ((l.handle ?? '').isNotEmpty) Text(l.handle!, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 12, color: Cyber.muted)),
                  ])),
                  const Text('فتح الحساب ›', style: TextStyle(color: Cyber.cyan, fontSize: 12.5, fontWeight: FontWeight.w700)),
                ]),
              )),
            ),
          )),
      ]);
    },
  );
}

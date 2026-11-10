import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/app_state.dart';
import '../../data/stage_store.dart';

class AuthPage extends StatefulWidget {
  const AuthPage({super.key});
  @override
  State<AuthPage> createState() => _AuthPageState();
}

class _AuthPageState extends State<AuthPage> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool busy = false;
  String? message;

  SupabaseClient get _c => Supabase.instance.client;

  Future<void> _run(Future<void> Function() f, String okMsg) async {
    setState(() { busy = true; message = null; });
    try {
      await f();
      await StageStore.instance.syncToProfile(); // after sign-in: put the device's stage on the profile so the books shelf matches
      message = okMsg;
    } on AuthException catch (e) {
      message = 'تعذّرت العملية: ${e.message}';
    } catch (_) {
      message = 'تعذّر الاتصال بالخادم.';
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!AppState.supabaseConfigured) return Scaffold(appBar: AppBar(title: const Text('الحساب')), body: const Center(child: Text('الخادم غير مضبوط.')));
    final user = _c.auth.currentUser;
    return Scaffold(
      appBar: AppBar(title: const Text('الحساب')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        if (user != null) ...[
          Text('مسجّل الدخول: ${user.email}'),
          const SizedBox(height: 12),
          FilledButton(onPressed: busy ? null : () => _run(() => _c.auth.signOut(), 'تم تسجيل الخروج.'), child: const Text('تسجيل الخروج')),
        ] else ...[
          TextField(controller: email, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr, decoration: const InputDecoration(labelText: 'البريد الإلكتروني')),
          const SizedBox(height: 10),
          TextField(controller: password, obscureText: true, textDirection: TextDirection.ltr, decoration: const InputDecoration(labelText: 'كلمة المرور (6 أحرف على الأقل)')),
          const SizedBox(height: 14),
          Row(children: [
            Expanded(child: FilledButton(onPressed: busy ? null : () => _run(() => _c.auth.signInWithPassword(email: email.text.trim(), password: password.text), 'تم تسجيل الدخول.'), child: const Text('دخول'))),
            const SizedBox(width: 10),
            Expanded(child: OutlinedButton(onPressed: busy ? null : () => _run(() => _c.auth.signUp(email: email.text.trim(), password: password.text), 'تم إنشاء الحساب. قد تحتاج لتأكيد بريدك أولاً.'), child: const Text('حساب جديد'))),
          ]),
        ],
        if (message != null) Padding(padding: const EdgeInsets.only(top: 14), child: Text(message!)),
        const SizedBox(height: 20),
        const Text('تسجيل الدخول اختياري: بدونه يُحفظ تقدّمك على هذا الجهاز فقط، ومعه يُزامَن مع الخادم. المساعد يتطلب تسجيل الدخول.', style: TextStyle(fontSize: 12.5, height: 1.6)),
      ]),
    );
  }
}

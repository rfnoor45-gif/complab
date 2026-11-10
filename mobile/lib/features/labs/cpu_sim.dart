/// Instruction-cycle model from "المعالجات الدقيقة" ch.2 §2-5 (printed pp. 28–31).
/// Phases: T0 address, T1 increment, T2 memory (fetch cycle); T3 decode, T4 read B, T5 ALU add (execute cycle, ADD A,B).
class CpuState {
  const CpuState({required this.pc, required this.mar, required this.mbr, required this.ir, required this.a, required this.b, required this.phase});
  final int pc;
  final int? mar;
  final String? mbr;
  final String? ir;
  final int a;
  final int b;
  final int phase; // number of phases already executed (0..6)

  static const stepIds = ['t0', 't1', 't2', 't3', 't4', 't5'];
  static const memory = <int, String>{201: 'ADD A,B'};

  factory CpuState.initial({int pc = 201, int a = 4, int b = 3}) => CpuState(pc: pc, mar: null, mbr: null, ir: null, a: a, b: b, phase: 0);

  bool get finished => phase >= 6;

  /// Executes the next phase and returns the new state.
  CpuState step() {
    switch (phase) {
      case 0: // T0: MAR <- PC
        return _copy(mar: pc, phase: 1);
      case 1: // T1: PC <- PC + 1 ; MBR <- memory[MAR]
        return _copy(pc: pc + 1, mbr: memory[mar] ?? '?', phase: 2);
      case 2: // T2: IR <- MBR
        return _copy(ir: mbr, phase: 3);
      case 3: // T3: instruction decoder analyses IR (no register changes)
        return _copy(phase: 4);
      case 4: // T4: control unit allows reading register B (no register changes)
        return _copy(phase: 5);
      case 5: // T5: ALU adds B to accumulator A, result stored in A
        return _copy(a: a + b, phase: 6);
      default:
        return this;
    }
  }

  CpuState _copy({int? pc, int? mar, String? mbr, String? ir, int? a, required int phase}) =>
      CpuState(pc: pc ?? this.pc, mar: mar ?? this.mar, mbr: mbr ?? this.mbr, ir: ir ?? this.ir, a: a ?? this.a, b: b, phase: phase);

  /// Components highlighted while phase [i] is being explained.
  static List<String> activeFor(int i) => const [
        ['PC', 'MAR'],
        ['PC', 'MAR', 'MEM', 'MBR'],
        ['MBR', 'IR'],
        ['IR', 'CU'],
        ['CU', 'B'],
        ['ALU', 'A', 'B'],
      ][i.clamp(0, 5)];
}

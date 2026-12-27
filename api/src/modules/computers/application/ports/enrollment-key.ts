export abstract class EnrollmentKey {
  abstract matches(candidate: string): boolean;
}

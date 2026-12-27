import { ComputerNotFoundError } from '../../domain/computer-errors.js';
import type { ComputerRepository } from '../ports/computer-repository.js';

export class RemoveComputer {
  constructor(private readonly computers: ComputerRepository) {}

  async execute(id: string): Promise<void> {
    if (!(await this.computers.remove(id))) throw new ComputerNotFoundError();
  }
}

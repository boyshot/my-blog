import { Injectable } from '@nestjs/common';

@Injectable()
export class AppConfig {
  static validateEnv(): void {
    const requiredEnvVars = [
      'DB_USERNAME',
      'DB_PASSWORD',
      'DB_NAME',
      'JWT_SECRET',
      'ADMIN_USERNAME',
      'ADMIN_PASSWORD',
    ];

    const missingVars = requiredEnvVars.filter((envVar) => {
      const value = process.env[envVar];
      return !value || value.trim() === '' || value === `troque_por_${envVar.toLowerCase()}`;
    });

    if (missingVars.length > 0) {
      console.error('❌ Variáveis de ambiente obrigatórias não configuradas:');
      missingVars.forEach((envVar) => {
        console.error(`   - ${envVar}`);
      });
      console.error('\n📝 Copie o arquivo .env.example e ajuste os valores:');
      console.error('   cp .env.example .env');
      console.error('   # Edite o arquivo .env com seus valores');
      process.exit(1);
    }
  }
}

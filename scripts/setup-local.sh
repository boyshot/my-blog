#!/bin/bash
# Script para configurar ambiente de desenvolvimento local

set -e

echo "🔧 Configurando ambiente de desenvolvimento local..."

# Criar arquivo .env se não existir
if [ ! -f .env ]; then
  echo "📝 Copiando .env.example para .env..."
  cp .env.example .env
  echo "✅ Arquivo .env criado"
else
  echo "⚠️  Arquivo .env já existe, pulando criação"
fi

# Verificar se variáveis de ambiente têm valores padrão
echo ""
echo "📋 Verificando variáveis de ambiente..."
if grep -q "troque_por_um_segredo_forte" .env; then
  echo "⚠️  JWT_SECRET ainda com valor padrão. Considere alterar em produção."
fi

if grep -q "troque_por_uma_senha_forte" .env; then
  echo "⚠️  ADMIN_PASSWORD ainda com valor padrão. Considere alterar em produção."
fi

echo ""
echo "✅ Setup concluído!"
echo ""
echo "📝 Próximos passos:"
echo "   1. Edite .env se quiser alterar os valores padrão"
echo "   2. npm run start:dev  # Para iniciar o servidor"
echo ""

SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c
.ONESHELL:

SERVER := $(shell node -e 'const fs=require("fs");const dotenv=require("dotenv");const env=dotenv.parse(fs.readFileSync(".env"));process.stdout.write(env.SERVER||"")')
REMOTE_KUBECONFIG := $(shell node -e 'const fs=require("fs");const dotenv=require("dotenv");const env=dotenv.parse(fs.readFileSync(".env"));process.stdout.write(env.REMOTE_KUBECONFIG||"")')
IMAGE_TAG := $(shell date +%Y%m%d%H%M%S)
IMAGE ?= my-blog:$(IMAGE_TAG)
LOCAL_IMAGE_ARCHIVE ?= /tmp/my-blog-$(IMAGE_TAG).tar
REMOTE_IMAGE_ARCHIVE ?= .kube/my-blog-$(IMAGE_TAG).tar

.PHONY: help check-server-env check-env build deploy deploy-full deploy-app clear reset status logs

help:
	@printf '%s\n' \
		'⚡ make deploy      - update only the application image' \
		'🚀 make deploy-full - full deploy: PostgreSQL and application' \
		'⚡ make deploy-app  - alias for make deploy' \
		'🧹 make clear   - remove application, PostgreSQL and data from the server' \
		'🔄 make reset   - clear the server and install the application again' \
		'🔎 make status  - show application and database resources' \
		'📜 make logs    - follow application logs' \
		'' \
		'Configure SERVER and REMOTE_KUBECONFIG in .env' \
		'' \
		'Optional command-line overrides: make deploy SERVER=user@host REMOTE_KUBECONFIG=/caminho/remoto'

check-server-env:
	@if [[ -z "$(SERVER)" || -z "$(REMOTE_KUBECONFIG)" ]]; then
		printf '❌ Configure SERVER e REMOTE_KUBECONFIG no .env ou pela linha de comando.\n'
		exit 1
	fi

check-env: check-server-env
	@printf '🔐 Validando variáveis do .env sem exibir valores...\n'
	node -e 'const fs=require("fs"); const dotenv=require("dotenv"); const env=dotenv.parse(fs.readFileSync(".env")); const required=["DB_USERNAME","DB_PASSWORD","DB_NAME","JWT_SECRET","ADMIN_USERNAME","ADMIN_PASSWORD"]; const issues=required.filter(key=>!env[key]||!env[key].trim()); if(env.DB_PASSWORD==="blog"||(env.DB_PASSWORD||"").length<12) issues.push("DB_PASSWORD"); if(["admin","troque_por_uma_senha_forte"].includes(env.ADMIN_PASSWORD)||(env.ADMIN_PASSWORD||"").length<12) issues.push("ADMIN_PASSWORD"); if(["troque_por_um_segredo_forte","change_me_in_production","blog-dev-secret-key:2024- change-in-production"].includes(env.JWT_SECRET)||(env.JWT_SECRET||"").length<32) issues.push("JWT_SECRET"); if(issues.length){console.error("❌ Atualize as variáveis: "+[...new Set(issues)].join(", ")); process.exit(1)} console.log("✅ Variáveis válidas")'

build:
	@printf '🐳 Construindo a imagem %s...\n' "$(IMAGE)"
	docker build -t "$(IMAGE)" .

deploy: deploy-app

deploy-app: check-server-env build
	@trap 'rm -f "$(LOCAL_IMAGE_ARCHIVE)"' EXIT
	printf '📦 Exportando a imagem da aplicação...\n'
	docker save "$(IMAGE)" -o "$(LOCAL_IMAGE_ARCHIVE)"
	printf '➡️ Transferindo a imagem para %s...\n' "$(SERVER)"
	scp "$(LOCAL_IMAGE_ARCHIVE)" "$(SERVER):$(REMOTE_IMAGE_ARCHIVE)"
	printf '🔐 Importando a imagem no K3s (pode solicitar senha sudo)...\n'
	ssh -t "$(SERVER)" "chmod 600 '$(REMOTE_IMAGE_ARCHIVE)' && sudo k3s ctr -n k8s.io images import '$(REMOTE_IMAGE_ARCHIVE)'"
	printf '🚀 Atualizando somente a aplicação e o Ingress...\n'
	sed "s|image: my-blog:home|image: $(IMAGE)|" k8s/20-app.yaml | ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl apply -f -"
	printf '⏳ Aguardando a aplicação ficar pronta...\n'
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl -n blog rollout status deployment/blog-app --timeout=180s"
	printf '🧹 Removendo o arquivo temporário do servidor...\n'
	ssh "$(SERVER)" "rm -f '$(REMOTE_IMAGE_ARCHIVE)'"
	printf '✅ Aplicação atualizada: http://192.168.1.19/\n'

deploy-full: check-env build
	@trap 'rm -f "$(LOCAL_IMAGE_ARCHIVE)"' EXIT
	printf '📦 Exportando a imagem...\n'
	docker save "$(IMAGE)" -o "$(LOCAL_IMAGE_ARCHIVE)"
	printf '➡️ Transferindo a imagem para %s...\n' "$(SERVER)"
	scp "$(LOCAL_IMAGE_ARCHIVE)" "$(SERVER):$(REMOTE_IMAGE_ARCHIVE)"
	printf '🔐 Importando a imagem no K3s (pode solicitar senha sudo)...\n'
	ssh -t "$(SERVER)" "chmod 600 '$(REMOTE_IMAGE_ARCHIVE)' && sudo k3s ctr -n k8s.io images import '$(REMOTE_IMAGE_ARCHIVE)'"
	printf '🧭 Preparando o namespace...\n'
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl apply -f -" < k8s/00-namespace.yaml
	printf '🔑 Atualizando o Secret sem exibir credenciais...\n'
	node -e 'const fs=require("fs"); const dotenv=require("dotenv"); const env=dotenv.parse(fs.readFileSync(".env")); const keys=["DB_USERNAME","DB_PASSWORD","DB_NAME","JWT_SECRET","ADMIN_USERNAME","ADMIN_PASSWORD"]; process.stdout.write(keys.map(key=>key+"="+env[key]).join("\n")+"\n")' | ssh "$(SERVER)" "bash -o pipefail -c 'export KUBECONFIG=\"$(REMOTE_KUBECONFIG)\"; kubectl create secret generic blog-app-secrets --namespace blog --from-env-file=/dev/stdin --dry-run=client -o yaml | kubectl apply -f -'"
	printf '🐘 Aplicando o PostgreSQL...\n'
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl apply -f -" < k8s/10-postgres.yaml
	printf '⏳ Aguardando o PostgreSQL ficar pronto...\n'
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl -n blog rollout status statefulset/blog-postgres --timeout=180s"
	printf '🚀 Aplicando aplicação e Ingress...\n'
	sed "s|image: my-blog:home|image: $(IMAGE)|" k8s/20-app.yaml | ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl apply -f -"
	printf '⏳ Aguardando a aplicação ficar pronta...\n'
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl -n blog rollout status deployment/blog-app --timeout=180s"
	printf '🧹 Removendo o arquivo temporário do servidor...\n'
	ssh "$(SERVER)" "rm -f '$(REMOTE_IMAGE_ARCHIVE)'"
	printf '✅ Deploy concluído: http://192.168.1.19/\n'

clear:
	@if [[ "$(CONFIRM_CLEAR)" != "1" ]]; then
		read -r -p "⚠️ Isso remove o namespace blog, banco de dados e todos os dados persistidos no servidor $(SERVER). Digite CLEAR para confirmar: " answer
		[[ "$$answer" == "CLEAR" ]] || { printf 'Cancelado.\n'; exit 1; }
	fi
	@printf '🧹 Removendo a aplicação, PostgreSQL, credenciais e dados persistidos em %s...\n' "$(SERVER)"
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl delete namespace blog --ignore-not-found --wait=true --timeout=180s"
	@printf '🧹 Removendo imagens antigas da aplicação no containerd...\n'
	ssh -t "$(SERVER)" "sudo bash -o pipefail -c 'while read -r image; do [[ -n \"\$$image\" ]] && sudo k3s ctr -n k8s.io images rm \"\$$image\" >/dev/null 2>&1 || true; done < <(sudo k3s ctr -n k8s.io images ls -q | grep \"my-blog:\" || true)'"
	@printf '🧹 Removendo arquivos temporários locais e remotos...\n'
	rm -f "$(LOCAL_IMAGE_ARCHIVE)"
	ssh "$(SERVER)" "rm -f '$(REMOTE_IMAGE_ARCHIVE)'"
	@while read -r image; do
		[[ -n "$$image" ]] && docker image rm "$$image" >/dev/null 2>&1 || true
	done < <(docker image ls --filter='reference=my-blog:*' --format '{{.Repository}}:{{.Tag}}')
	@printf '✅ Aplicação, banco e dados remotos removidos.\n'

reset: clear deploy-full

status:
	@printf '🔎 Estado dos recursos no namespace blog:\n'
	ssh "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl -n blog get pods,svc,ingress,pvc"

logs:
	@printf '📜 Acompanhando os logs da aplicação (Ctrl+C para sair)...\n'
	ssh -t "$(SERVER)" "KUBECONFIG='$(REMOTE_KUBECONFIG)' kubectl -n blog logs -f deployment/blog-app"

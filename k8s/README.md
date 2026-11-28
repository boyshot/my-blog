# Deploy no K3s local

## Recursos

- A aplicação fica no namespace `blog`, com Service interno `blog-app:80`.
- O Traefik existente publica a aplicação na LAN por `http://192.168.1.19` e por `http://blog.home.arpa`.
- O PostgreSQL fica em um StatefulSet e não é exposto fora do cluster.
- O volume de 5 GiB usa a StorageClass `local-path` do K3s. Ele persiste reinicializações, mas não substitui backup.
- A imagem usa `imagePullPolicy: Never`; o `Makefile` carrega uma tag exclusiva no containerd do K3s em cada deploy.

## Deploy

Pré-requisitos na máquina de desenvolvimento: GNU Make, Docker, Node.js com as dependências instaladas (`npm ci`) e acesso SSH ao servidor.

Para substituir somente a imagem da aplicação, preservando PostgreSQL, Secret e dados persistidos:

```bash
make deploy
```

`make deploy-app` é um alias equivalente.

Para uma instalação completa, o `make deploy-full`:

1. Valida as variáveis obrigatórias e rejeita credenciais padrão/fracas sem exibi-las.
2. Constrói e transfere uma imagem com tag única.
3. Solicita `sudo` interativamente no servidor para importar a imagem no K3s.
4. Cria/atualiza o Secret diretamente pela conexão SSH, sem gravar os valores em arquivo temporário.
5. Aplica os manifests, aguarda PostgreSQL e a aplicação, e remove os arquivos `.tar`.

```bash
make deploy-full
```

Configure o servidor e o kubeconfig remoto no `.env`:

```bash
SERVER=usuario@servidor
REMOTE_KUBECONFIG=/caminho/remoto/kubeconfig
```

Também é possível sobrescrever temporariamente essas configurações na linha de comando:

```bash
make deploy SERVER=usuario@servidor REMOTE_KUBECONFIG=/caminho/remoto/kubeconfig
```

Use `make status` para conferir os recursos e `make logs` para acompanhar os logs da aplicação.

## Limpeza e reinstalação

Para remover a aplicação, o PostgreSQL, o Secret, o Ingress e o PVC com todos os dados do blog:

```bash
make clear
```

O comando pede a confirmação digitando `CLEAR` antes de alterar o servidor. Em automações, use `CONFIRM_CLEAR=1` para confirmar explicitamente:

```bash
make clear CONFIRM_CLEAR=1
```

Para limpar o servidor e instalá-lo novamente em uma única operação:

```bash
make reset
```

O `make reset` também pode receber `CONFIRM_CLEAR=1`. Ele executa primeiro a limpeza e depois `make deploy`, recriando namespace, Secret, PostgreSQL, PVC, aplicação e Ingress.

> Se alterar `DB_PASSWORD` depois que o PVC já foi inicializado, atualizar o Secret não altera a senha da role dentro do PostgreSQL. Faça a rotação da senha no banco e no `.env` em conjunto.

O acesso por IP não exige DNS. Para usar o nome `blog.home.arpa`, configure o DNS da rede local para apontá-lo a `192.168.1.19`.

```bash
curl http://192.168.1.19/
```

O Ingress sem host encaminha acessos por IP e hosts não correspondidos por regras mais específicas para o blog. Para futuras aplicações no mesmo Traefik, use Ingresses com hosts próprios. O Ingress inicial usa HTTP na rede interna; para enviar credenciais administrativas por redes não totalmente confiáveis, configure TLS com uma autoridade certificadora confiável pelos clientes.

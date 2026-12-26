# Versão 0.0.10

Baseada no código Android 0.0.9 recuperado. A versão 0.0.4 foi ignorada.

## Nuvem e contas

- Cadastro aberto e login por nome de usuário e senha no app e no site
- Senhas armazenadas pelo servidor como hashes PBKDF2 com salt
- Sincronização ao entrar em Cantos e ação manual
- Envio de gravações publicadas localmente e download autenticado do catálogo
- Áudio validado por SHA-256 e revisões para detectar conflitos
- Membro pode enviar novo canto, mas não editar nem remover canto sincronizado

## Painel e atualização

- Site com login, catálogo e painel administrativo para editar dados ou retirar cantos
- Administrador usa a conta `admin` com a senha aleatória impressa na implantação
- Aba `Att. app` separada de Cantos
- Manifesto e APK 0.0.10 publicados em HTTPS, download conferido por SHA-256
- Instalação usa PackageInstaller, com confirmação do Android

## Teste

A 0.0.10 foi instalada por USB no Galaxy S23 Ultra e abriu sem crash. O cadastro, login e permissões foram testados em ambiente local. O APK e o endpoint de atualização estão publicados. Ainda não foi feito o envio real das gravações `Teste` e `Defumação jurema` do aparelho, pois ele ainda mostra que não há sessão de conta conectada. Entre ou crie uma conta no app para enviar esses dois cantos. Depois use a mesma conta no site para vê-los.

O Android exibiu um aviso de compatibilidade 16 KB para as bibliotecas nativas Vosk e JNA herdadas da 0.0.9. O aplicativo abriu após dispensar o aviso. A atualização dessas bibliotecas segue como melhoria técnica.

## APK

`ase-kwe-kesan-0.0.10.apk`

SHA-256: 2625c944d79d22fde88cb2fa5a8d31b66c2af440473c1195a07fd61e6520d481

O APK mantém a mesma assinatura da versão 0.0.9 instalada antes do teste.

# Compilação Android 0.0.2

O projeto foi compilado com Gradle 9.3.0, Android Gradle Plugin 8.13.2, Android SDK 35 e Java 25 incluído no Android Studio. A versão mínima está definida como Android 6 (API 23). O app não solicita acesso à internet e inclui a gravação externa CC BY 3.0 descrita em `CATALOGO-E-LICENCAS.md`.

## Compilar no Windows

```powershell
.\gradlew.bat :app:assembleDebug
```

## Artefato criado

- Versão: `0.0.2` (debug)
- Aplicativo: `Asé Kwe San`
- Identificador: `br.com.asekwesan.app`
- APK: `app/build/outputs/apk/debug/app-debug.apk`
- A cópia desta entrega fica em `releases/v0.0.2/Ase-Kwe-San-0.0.2-debug.apk`.

O APK foi compilado e o identificador/nome foram confirmados com `aapt dump badging`. A gravação externa foi confirmada dentro do APK com tamanho sem compressão de 48.637.293 bytes, igual ao original. O pacote não solicita permissões do sistema. A reprodução foi implementada, mas sua inicialização visual e o áudio não foram verificados em dispositivo porque a máquina não tem o driver de virtualização necessário e não havia telefone conectado.

# microBlock IDE (Offline Version)

Offline desktop version of the microBlock IDE.

**Current Version:** V3.2.0  
**Compatible OS:** Windows 10 or later, macOS (Apple Silicon), Linux

## Prerequisites

Before getting started, make sure the following tools are installed:

- Git
- Node.js v12.22.12
- npm
- Python 3.10
- Visual Studio Build Tools 2019 (Windows only)

### 1. Install Node.js

We recommend using **Node.js v12.22.12** via `nvm` to develop this repository.

```bash
nvm install 12.22.12
nvm use 12.22.12
```

Verify the installation:

```bash
node --version
npm --version
```

### 2. Install Python 3.10

#### Windows

Install the Python Install Manager using Windows Package Manager (WinGet):

```cmd
winget install 9NQ7512CXL7T -e
```

Alternatively, download the Python Install Manager from:

https://www.python.org/downloads/

After installation, restart Command Prompt or PowerShell.

Install Python 3.10:

```cmd
py install 3.10
```

Verify the installation:

```cmd
py -3.10 --version
```

List all installed Python versions:

```cmd
py list
```

> If the `py install` command conflicts with the legacy Python Launcher,
> use `pymanager install 3.10` instead.

#### Linux / macOS

Install Python 3.10 using a package manager or installer appropriate for your operating system.

Verify the installation:

```bash
python3.10 --version
```

### 3. Install Visual Studio Build Tools 2019 (Windows Only)

Visual Studio Build Tools 2019 is required to compile native Node.js
modules, including `@serialport/bindings`, using `node-gyp`.

Open PowerShell as Administrator and run:

```powershell
winget install -e --id Microsoft.VisualStudio.2019.BuildTools --override "--passive --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

Alternatively, install Visual Studio Build Tools 2019 manually
using Visual Studio Installer.

Make sure the following workload and components are installed:

- Desktop development with C++
- MSVC v142 - VS 2019 C++ x64/x86 build tools
- Windows 10 SDK
- MSBuild

If Visual Studio Build Tools 2019 is already installed, open
Visual Studio Installer and select **Modify** to verify that
the required components are installed.

After installation, restart Command Prompt or PowerShell.

Configure npm to use Visual Studio 2019:

```bash
npm config set msvs_version 2019
```

Verify the configuration:

```bash
npm config get msvs_version
```

The output should display:

```text
2019
```

> Visual Studio Build Tools 2019 is recommended for compatibility
> with Node.js v12.22.12 and node-gyp v5.1.0.
> Visual Studio 2022 is not directly supported by this older
> version of node-gyp.

## Getting Started

### 1. Clone the project

```bash
git clone https://github.com/inexglobal/microBlock-IDE.git
cd microBlock-IDE
```

### 2. Create a Python 3.10 virtual environment

#### Windows

```cmd
py -3.10 -m venv venv
```

#### Linux / macOS

```bash
python3.10 -m venv venv
```

### 3. Activate the virtual environment

#### Linux / macOS

```bash
source venv/bin/activate
```

#### Windows (Command Prompt)

```cmd
venv\Scripts\activate.bat
```

#### Windows (PowerShell)

If PowerShell blocks script execution, configure the execution
policy for the current user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

This configuration only needs to be performed once and does not
require administrator privileges.

Activate the virtual environment:

```powershell
.\venv\Scripts\Activate.ps1
```

#### Verify the virtual environment

Verify the active Python version:

```bash
python --version
```

The output should display Python 3.10.x.

Make sure that `(venv)` appears at the beginning of your terminal
prompt, indicating that the virtual environment is active.

### 4. Install `electron-rebuild`

```bash
npm install --save-dev electron-rebuild
```

### 5. Install the dependencies

```bash
npm install
```

### 6. Run the program

```bash
npm start
```

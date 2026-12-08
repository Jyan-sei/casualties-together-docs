# Building

This page covers the guide for building the project and setting up the environment. **Building for C:U Demo is currently broken.**

## Project Setup

Setting up the project is overall the same across Windows and Linux, with minor differences covered in the next categories.

First step is cloning the project from the github, using:

`
git clone https://github.com/creaturefeaturelarry/casualties-together.git
`


After that, run `py scripts/prepare_workspace.py` (Make sure you have dotNet installed.)


This automatically copies your game to `CU_Fullgame`, sets up BepInEx, and does some extra patches.

CUCoreLib is currently **NOT** included. You will have to manually download it and place it in `libs/dlls/CUCoreLib/`

CUCoreLib Download:

- [CUCoreLib](https://github.com/jimmyking9999999/CUCoreLib/releases)

## Windows

Recommended IDE: Visual Studio 2022

There's not much specific for installing it on Windows; considering it's the intended platform for development.


## Linux

Recommended IDE: Rider

Inside of CasualtiesTogether.csproj, find:

```
<Target Name="BuildSteamIo" BeforeTargets="BeforeBuild">
		<PropertyGroup>
			<_VcVars64 Condition="Exists('C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat')">C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat</_VcVars64>
			<_VcVars64 Condition="'$(_VcVars64)' == '' and Exists('C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat')">C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat</_VcVars64>
			<_VcVars64 Condition="'$(_VcVars64)' == '' and Exists('C:\Program Files\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat')">C:\Program Files\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat</_VcVars64>
			<_VcVars64 Condition="'$(_VcVars64)' == '' and Exists('C:\Program Files\Microsoft Visual Studio\2022\Enterprise\VC\Auxiliary\Build\vcvars64.bat')">C:\Program Files\Microsoft Visual Studio\2022\Enterprise\VC\Auxiliary\Build\vcvars64.bat</_VcVars64>
		</PropertyGroup>
		<Error Condition="'$(_VcVars64)' == ''" Text="vcvars64.bat was not found. Install Visual Studio 2022 Build Tools, Community, Professional, or Enterprise with the Desktop development with C++ workload." />
		<Exec WorkingDirectory="$(MSBuildProjectDirectory)\Native" Command="cmd /c &quot;call &quot;$(_VcVars64)&quot; &amp;&amp; cl /nologo /O2 /LD /W3 /Fo&quot;$(MSBuildProjectDirectory)\Native\TogetherSteamIo.obj&quot; TogetherSteamIo.c /link /OUT:&quot;$(MSBuildProjectDirectory)\Native\TogetherSteamIo.dll&quot;&quot;" />
	</Target>
```

This is Windows specific, and breaks building. So if you are on Linux, you will have to remove this. **Don't commit the .csproj change**.

### Running the game

Inside of CU_Fullgame, use `wine CasualtiesUnknown.exe` or just open it from your file browser if Wine is set as default for opening .exe files
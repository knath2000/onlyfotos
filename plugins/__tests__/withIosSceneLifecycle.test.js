const { describe, expect, it } = require('@jest/globals');

const { setLaunchConfigurationToRelease } = require('../withIosSceneLifecycle');

const scheme = (launch) => `
   <TestAction
      buildConfiguration = "Debug">
   </TestAction>
   <LaunchAction
      buildConfiguration = "${launch}"
      launchStyle = "0">
   </LaunchAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>`;

describe('setLaunchConfigurationToRelease', () => {
  it('changes only the Run action', () => {
    expect(setLaunchConfigurationToRelease(scheme('Debug'))).toBe(scheme('Release'));
  });

  it('changes nothing when applied again', () => {
    expect(setLaunchConfigurationToRelease(scheme('Release'))).toBe(scheme('Release'));
  });

  it('fails when the scheme has no Run action', () => {
    expect(() => setLaunchConfigurationToRelease('<Scheme></Scheme>')).toThrow('LaunchAction');
  });
});
